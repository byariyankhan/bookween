package com.bookween.core.network

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** The credential this device holds, and who it belongs to. */
data class SessionDto(
    /**
     * The RAW session-row token, not the signed cookie value.
     *
     * Both work as a bearer credential; this is the one that appears in
     * `session.token`, so a support question about a device can be answered by
     * looking the row up. See `packages/api-contract/contract/authentication.md`.
     */
    val token: String,
    val userId: String,
    val name: String,
    val email: String,
    val emailVerified: Boolean,
    val image: String?,
)

sealed interface AuthResult {
    data class SignedIn(val session: SessionDto) : AuthResult

    /**
     * The server said no, with a reason a reader can act on — wrong password,
     * email already registered. Shown as-is: the server's wording is the
     * product's wording, and inventing a friendlier one here means two
     * different explanations for the same refusal.
     */
    data class Rejected(val message: String) : AuthResult

    /**
     * 429. Sharper here than anywhere else in the app: every `/api/auth`
     * route counts per IP, never per session, and behind a Bangladeshi
     * carrier NAT thousands of readers share one address.
     */
    data class RateLimited(val retryAfterSeconds: Int?) : AuthResult
    data class Offline(val cause: String) : AuthResult
    data class Failed(val reason: String) : AuthResult
}

sealed interface OtpResult {
    data object Done : OtpResult

    /** Wrong code, attempts left. The reader tries again. */
    data class Wrong(val message: String) : OtpResult

    /**
     * Expired, or three wrong tries. The entry is discarded server-side, so
     * retyping cannot work — the screen must offer a NEW code, not another
     * attempt. Telling these apart is the whole reason this is not one case.
     */
    data class Dead(val message: String) : OtpResult

    data class RateLimited(val retryAfterSeconds: Int?) : OtpResult
    data class Offline(val cause: String) : OtpResult
    data class Failed(val reason: String) : OtpResult
}

sealed interface SessionResult {
    data class Active(val session: SessionDto) : SessionResult

    /** No session row: signed out elsewhere, expired, or suspended. Wipe the token. */
    data object SignedOut : SessionResult
    data class Offline(val cause: String) : SessionResult
    data class Failed(val reason: String) : SessionResult
}

/** Everything the app does with Better-Auth. */
interface AuthSource {
    suspend fun signUp(
        name: String,
        email: String,
        password: String,
        dateOfBirth: String,
        gender: String,
    ): AuthResult

    suspend fun signIn(email: String, password: String): AuthResult
    suspend fun sendVerificationOtp(email: String): OtpResult
    suspend fun verifyEmail(email: String, otp: String): OtpResult
    suspend fun requestPasswordReset(email: String): OtpResult
    suspend fun checkResetOtp(email: String, otp: String): OtpResult
    suspend fun resetPassword(email: String, otp: String, password: String): OtpResult
    suspend fun signOut(token: String): Boolean
    suspend fun session(token: String): SessionResult
}

/** Constants the server owns. Wrong here means a screen that cannot succeed. */
object AuthConstants {
    /** Seven, not the plugin's default six — `emailOTP({ otpLength: 7 })`. */
    const val OTP_LENGTH = 7

    /** `OTP_RESEND_SECONDS` in `apps/web/src/lib/auth-otp.ts`. */
    const val OTP_RESEND_SECONDS = 60

    const val TYPE_EMAIL_VERIFICATION = "email-verification"
    const val TYPE_FORGET_PASSWORD = "forget-password"
}

class HttpAuthSource(
    private val baseUrl: String,
) : AuthSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun signUp(
        name: String,
        email: String,
        password: String,
        dateOfBirth: String,
        gender: String,
    ): AuthResult = auth("/sign-up/email") {
        put("name", name)
        put("email", email)
        put("password", password)
        put("dateOfBirth", dateOfBirth)
        put("gender", gender)
    }

    override suspend fun signIn(email: String, password: String): AuthResult =
        auth("/sign-in/email") {
            put("email", email)
            put("password", password)
        }

    override suspend fun sendVerificationOtp(email: String): OtpResult =
        otp("/email-otp/send-verification-otp") {
            put("email", email)
            put("type", AuthConstants.TYPE_EMAIL_VERIFICATION)
        }

    override suspend fun verifyEmail(email: String, otp: String): OtpResult =
        otp("/email-otp/verify-email") {
            put("email", email)
            put("otp", otp)
        }

    override suspend fun requestPasswordReset(email: String): OtpResult =
        otp("/forget-password/email-otp") { put("email", email) }

    override suspend fun checkResetOtp(email: String, otp: String): OtpResult =
        otp("/email-otp/check-verification-otp") {
            put("email", email)
            put("otp", otp)
            put("type", AuthConstants.TYPE_FORGET_PASSWORD)
        }

    override suspend fun resetPassword(email: String, otp: String, password: String): OtpResult =
        otp("/email-otp/reset-password") {
            put("email", email)
            put("otp", otp)
            put("password", password)
        }

    /**
     * Deletes this device's session row and leaves every other device alone.
     *
     * The empty body is REQUIRED. A bodyless POST is answered
     * `415 Content-Type is required`, and a JSON content-type carrying nothing
     * is `400 Invalid JSON in request body`. Neither error mentions
     * authentication, so an app that posts an empty sign-out looks to its
     * author like a broken token.
     */
    override suspend fun signOut(token: String): Boolean = withContext(Dispatchers.IO) {
        val request = post("/sign-out", buildJsonObject { }.toString()).bearer(token).build()
        runCatching { client.newCall(request).execute().use { it.isSuccessful } }.getOrDefault(false)
    }

    override suspend fun session(token: String): SessionResult = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/auth/get-session")
            .header("Accept", "application/json")
            .header("Authorization", "Bearer $token")
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val body = response.body?.string()
                when {
                    response.code == 401 -> SessionResult.SignedOut
                    !response.isSuccessful -> SessionResult.Failed("HTTP ${response.code}")
                    // Better-Auth answers 200 with a literal `null` when there
                    // is no session. Treating that as a parse failure would
                    // leave a dead token on the device forever.
                    else -> {
                        val root = root(body)
                        val user = root?.get("user") as? JsonObject
                        if (user == null) SessionResult.SignedOut
                        else SessionResult.Active(sessionFrom(user, token))
                    }
                }
            }
        } catch (e: IOException) {
            SessionResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    private suspend fun auth(path: String, body: JsonBuilder): AuthResult =
        withContext(Dispatchers.IO) {
            try {
                client.newCall(post(path, buildJsonObject(body).toString()).build()).execute().use { response ->
                    val raw = response.body?.string()
                    when {
                        response.isSuccessful -> {
                            val root = root(raw)
                            val token = root?.string("token")
                            val user = root?.get("user") as? JsonObject
                            if (token == null || user == null) {
                                AuthResult.Failed("the response carried no session")
                            } else {
                                AuthResult.SignedIn(sessionFrom(user, token))
                            }
                        }
                        response.code == 429 ->
                            AuthResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                        // 4xx from Better-Auth carries a message written for a
                        // reader. 5xx does not, and must not be shown as one.
                        response.code in 400..499 ->
                            AuthResult.Rejected(message(raw) ?: "That didn't work. Please try again.")
                        else -> AuthResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                AuthResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    private suspend fun otp(path: String, body: JsonBuilder): OtpResult =
        withContext(Dispatchers.IO) {
            try {
                client.newCall(post(path, buildJsonObject(body).toString()).build()).execute().use { response ->
                    val raw = response.body?.string()
                    when {
                        response.isSuccessful -> OtpResult.Done
                        response.code == 429 ->
                            OtpResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                        response.code in 400..499 -> {
                            val message = message(raw) ?: "That code didn't work. Please try again."
                            if (DEAD_CODE.containsMatchIn(message)) OtpResult.Dead(message)
                            else OtpResult.Wrong(message)
                        }
                        else -> OtpResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                OtpResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    private fun post(path: String, body: String) = Request.Builder()
        .url("${baseUrl.trimEnd('/')}/api/auth${path}")
        .post(body.toRequestBody(JSON_MEDIA))
        .header("Accept", "application/json")

    private fun Request.Builder.bearer(token: String) = header("Authorization", "Bearer $token")

    private fun sessionFrom(user: JsonObject, token: String) = SessionDto(
        token = token,
        userId = user.string("id").orEmpty(),
        name = user.string("name").orEmpty(),
        email = user.string("email").orEmpty(),
        emailVerified = (user["emailVerified"] as? JsonPrimitive)?.booleanOrNull ?: false,
        image = user.string("image"),
    )

    private fun message(raw: String?): String? = root(raw)?.string("message")

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()

        /**
         * A code that cannot be retyped, told apart from one that can.
         *
         * The same test the web makes on the same messages
         * (`components/auth/email-otp-form.tsx`): after three wrong tries or
         * five minutes the server discards the entry, and offering "try again"
         * then sends the reader round a loop that can never end.
         */
        val DEAD_CODE = Regex("""expired|too many|attempts""", RegexOption.IGNORE_CASE)
    }
}

private typealias JsonBuilder = kotlinx.serialization.json.JsonObjectBuilder.() -> Unit
