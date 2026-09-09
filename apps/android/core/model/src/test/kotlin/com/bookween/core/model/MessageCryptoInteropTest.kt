package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.io.File
import java.util.Base64
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Two implementations of one wire format, checked against each other.
 *
 * Everything else in [MessageCryptoTest] proves this code is self-consistent,
 * which is not the property that matters. A message written on a phone has to
 * open in a browser, and nothing about that is enforced by a type: it is the
 * same curve, the same HKDF salt and info string, the same IV packing and the
 * same base64 alphabet, and any one of them quietly different produces
 * ciphertext the other side reads as corruption.
 *
 * So the fixture below was SEALED BY THE WEB — `node
 * apps/web/scripts/verify-message-crypto.mjs --emit` runs the real
 * `lib/message-crypto.ts` algorithm through Node's WebCrypto — and this test
 * opens it. The other direction is the file this test writes out, which
 * `--verify` opens over there. Neither side is trusted to check itself.
 */
class MessageCryptoInteropTest {

    private val json = Json { ignoreUnknownKeys = true }

    private val fixture: JsonObject by lazy {
        val stream = javaClass.getResourceAsStream("/message-crypto-web.json")
        assertNotNull(stream, "run: node apps/web/scripts/verify-message-crypto.mjs --emit")
        json.parseToJsonElement(stream.reader().readText()) as JsonObject
    }

    private fun JsonObject.text(key: String) = (this[key] as JsonPrimitive).content
    private fun JsonObject.obj(key: String) = this[key] as JsonObject

    private fun jwkOf(node: JsonObject) = node.obj("publicKeyJwk").let {
        PublicKeyJwk(it.text("kty"), it.text("crv"), it.text("x"), it.text("y"))
    }

    private fun identityOf(node: JsonObject): EcMessageIdentity {
        val pkcs8 = Base64.getDecoder().decode(node.text("pkcs8"))
        return assertNotNull(
            EcMessageIdentity.restore(node.text("deviceId"), pkcs8, jwkOf(node)),
            "the web's PKCS#8 private key did not load on the JVM",
        )
    }

    @Test
    fun `this device opens a message the web sealed`() {
        val phone = identityOf(fixture.obj("phone"))
        val sender = jwkOf(fixture.obj("sender"))
        val sealed = fixture.obj("sealed")
        val envelope = (sealed["envelopes"] as JsonArray)
            .map { it as JsonObject }
            .single { it.text("deviceId") == "phone" }

        assertEquals(
            fixture.text("text"),
            MessageCrypto.open(
                phone,
                sender,
                envelope.text("wrappedKey"),
                sealed.text("ciphertext"),
            ),
            "the curve, the KDF, the IV packing or the base64 alphabet disagrees with the web",
        )
    }

    @Test
    fun `the reader's other device opens the same ciphertext through its own envelope`() {
        // One body, one envelope each: the property the whole content-key
        // scheme exists for, verified across implementations rather than
        // within one.
        val other = identityOf(fixture.obj("other"))
        val sender = jwkOf(fixture.obj("sender"))
        val sealed = fixture.obj("sealed")
        val envelope = (sealed["envelopes"] as JsonArray)
            .map { it as JsonObject }
            .single { it.text("deviceId") == "other" }

        assertEquals(
            fixture.text("text"),
            MessageCrypto.open(other, sender, envelope.text("wrappedKey"), sealed.text("ciphertext")),
        )
    }

    @Test
    fun `an envelope addressed to another device reads nothing here`() {
        val phone = identityOf(fixture.obj("phone"))
        val sender = jwkOf(fixture.obj("sender"))
        val sealed = fixture.obj("sealed")
        val notMine = (sealed["envelopes"] as JsonArray)
            .map { it as JsonObject }
            .single { it.text("deviceId") == "other" }

        assertNull(
            MessageCrypto.open(phone, sender, notMine.text("wrappedKey"), sealed.text("ciphertext")),
        )
    }

    @Test
    fun `a pre-0075 message opens against the sender's old key and nothing else`() {
        // The bug this signature exists to prevent: the web looks the legacy
        // row up in one map of every device with SELF LAST, so a browser whose
        // own id is "legacy" derives against itself and cannot read a single
        // message from before per-device keys.
        val phone = identityOf(fixture.obj("phone"))
        val sender = jwkOf(fixture.obj("sender"))
        val legacy = fixture.obj("legacy")

        assertEquals(
            legacy.text("text"),
            MessageCrypto.openLegacy(phone, sender, legacy.text("ciphertext")),
        )
        assertNull(
            MessageCrypto.openLegacy(phone, phone.publicKeyJwk, legacy.text("ciphertext")),
            "deriving against itself must read nothing",
        )
    }

    @Test
    fun `and this device seals something the web can open`() {
        // The other direction. This writes the fixture; the assertion that it
        // really opens in a browser is `--verify` on the Node side, which is
        // where a browser's crypto actually lives.
        val phone = EcMessageIdentity.generate("phone")
        val web = EcMessageIdentity.generate("web")
        val text = "ফিরতি বার্তা — this one was sealed on Android 📱"
        val sealed = assertNotNull(
            MessageCrypto.seal(phone, listOf(DeviceKey("web", web.publicKeyJwk)), text),
        )

        val out = buildJsonObject {
            put("note", "Sealed by MessageCryptoInteropTest. Opened by verify-message-crypto.mjs --verify.")
            put("text", text)
            put("phone", buildJsonObject {
                put("deviceId", phone.deviceId)
                put("publicKeyJwk", jwkJson(phone.publicKeyJwk))
            })
            put("web", buildJsonObject {
                put("deviceId", web.deviceId)
                put("publicKeyJwk", jwkJson(web.publicKeyJwk))
                put("pkcs8", Base64.getEncoder().encodeToString(web.privateKeyBytes()))
            })
            put("sealed", buildJsonObject {
                put("ciphertext", sealed.ciphertext)
                put("envelopes", buildJsonArray {
                    for (envelope in sealed.envelopes) {
                        add(
                            buildJsonObject {
                                put("deviceId", envelope.deviceId)
                                put("wrappedKey", envelope.wrappedKey)
                            },
                        )
                    }
                })
            })
        }

        val file = File("build/message-crypto-android.json")
        file.parentFile.mkdirs()
        file.writeText(json.encodeToString(JsonObject.serializer(), out))

        // What this side CAN prove without a browser: the shape the other side
        // will be handed is the shape the server accepts.
        assertTrue(phone.publicKeyJwk.isWellFormed)
        assertTrue(sealed.envelopes.single().wrappedKey.length < 120)
        assertTrue(file.exists())
    }

    private fun jwkJson(jwk: PublicKeyJwk) = buildJsonObject {
        put("kty", jwk.kty)
        put("crv", jwk.crv)
        put("x", jwk.x)
        put("y", jwk.y)
    }
}
