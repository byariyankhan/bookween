package com.bookween.feature.account

/** Test tags for the account screens. */
object AccountTags {
    // The settings hub: one row per site row, plus one per policy document.
    const val SETTINGS = "settings:screen"
    fun row(key: String) = "settings:row:$key"
    fun policy(key: String) = "settings:policy:$key"

    // Edit Profile.
    const val PROFILE = "settings:profile"
    const val PROFILE_PHOTO = "settings:profile:photo"
    const val PROFILE_FIRST = "settings:profile:first"
    const val PROFILE_LAST = "settings:profile:last"
    const val PROFILE_BIO = "settings:profile:bio"
    const val PROFILE_ABOUT = "settings:profile:about"
    const val PROFILE_SAVE = "settings:profile:save"
    const val PROFILE_ERROR = "settings:profile:error"
    const val PROFILE_SAVED = "settings:profile:saved"

    // Email and password.
    const val SECURITY = "settings:account"
    const val EMAIL_NEW = "settings:account:new-email"
    const val EMAIL_PASSWORD = "settings:account:email-password"
    const val EMAIL_SEND = "settings:account:send-code"
    const val EMAIL_CODE = "settings:account:code"
    const val EMAIL_VERIFY = "settings:account:verify"
    const val EMAIL_DONE = "settings:account:email-done"
    const val PASSWORD_CURRENT = "settings:account:current-password"
    const val PASSWORD_NEW = "settings:account:new-password"
    const val PASSWORD_CONFIRM = "settings:account:confirm-password"
    const val PASSWORD_SAVE = "settings:account:change-password"
    const val SECURITY_ERROR = "settings:account:error"
    const val SECURITY_DONE = "settings:account:done"

    // Notification preferences.
    const val PREFERENCES = "settings:notifications"
    fun mute(type: String) = "settings:mute:$type"

    // Blocked users.
    const val BLOCKED = "settings:blocked"
    const val BLOCKED_EMPTY = "settings:blocked:empty"
    fun blocked(id: String) = "settings:blocked:row:$id"
    fun unblock(id: String) = "settings:blocked:unblock:$id"

    // Data & Privacy, and the delete that lives at the bottom of it.
    const val DATA_PRIVACY = "settings:data-privacy"
    const val DEVICES = "settings:devices"
    const val DELETE_PASSWORD = "settings:delete:password"
    const val DELETE_CONFIRM = "settings:delete:confirm"
    const val DELETE_SUBMIT = "settings:delete:submit"
    const val DELETE_ERROR = "settings:delete:error"

    // One written policy.
    const val POLICY = "policy:screen"
    fun related(key: String) = "policy:related:$key"

    const val NOTIFICATIONS = "notifications:screen"
    const val NOTIFICATIONS_EMPTY = "notifications:empty"
    const val NOTIFICATIONS_READ_ALL = "notifications:read-all"
    fun notification(id: String) = "notifications:row:$id"
    fun confirm(id: String) = "notifications:confirm:$id"
    fun decline(id: String) = "notifications:decline:$id"

    const val FRIENDS = "friends:screen"
    const val FRIENDS_EMPTY = "friends:empty"
    fun friend(id: String) = "friends:row:$id"
    fun accept(id: String) = "friends:accept:$id"
    fun reject(id: String) = "friends:reject:$id"
}
