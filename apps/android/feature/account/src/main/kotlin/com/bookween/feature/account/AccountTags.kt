package com.bookween.feature.account

/** Test tags for the account screens. */
object AccountTags {
    const val SETTINGS = "settings:screen"
    const val SETTINGS_BIO = "settings:bio"
    const val SETTINGS_ABOUT = "settings:about"
    const val SETTINGS_SAVE = "settings:save"
    const val SETTINGS_ERROR = "settings:error"
    const val SETTINGS_SAVED = "settings:saved"
    const val SIGN_OUT = "settings:signout"
    const val SETTINGS_DEVICES = "settings:devices"
    const val SETTINGS_DRAFTS = "settings:drafts"
    const val SETTINGS_FRIENDS = "settings:friends"
    fun mute(type: String) = "settings:mute:$type"
    fun interest(slug: String) = "settings:interest:$slug"
    fun language(id: String) = "settings:language:$id"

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
