package com.bookween.feature.messages

/** Test tags for the messaging screens. Named once so a rename cannot half-happen. */
object MessageTags {
    const val CHATS = "messages:chats"
    const val CHATS_BACK = "messages:chats:back"
    const val CHATS_NEW = "messages:chats:new"
    const val CHATS_SEARCH = "messages:chats:search"
    const val CHATS_EMPTY = "messages:chats:empty"
    const val CHATS_SKELETON = "messages:chats:skeleton"
    fun tab(name: String) = "messages:tab:$name"
    fun row(id: String) = "messages:row:$id"
    fun time(id: String) = "messages:time:$id"

    const val NEW_CHAT = "messages:newchat"
    const val NEW_CHAT_SEARCH = "messages:newchat:search"
    fun person(id: String) = "messages:person:$id"

    const val THREAD = "messages:thread"
    const val THREAD_BACK = "messages:thread:back"
    const val THREAD_PROFILE = "messages:thread:profile"
    const val THREAD_KEBAB = "messages:thread:actions"
    const val THREAD_STATUS = "messages:thread:status"
    const val THREAD_NOTICE = "messages:thread:notice"
    const val THREAD_EARLIER = "messages:thread:earlier"
    const val COMPOSER = "messages:composer"
    const val COMPOSER_SEND = "messages:composer:send"
    const val COMPOSER_BLOCKED = "messages:composer:blocked"
    fun bubble(id: String) = "messages:bubble:$id"

    const val REQUEST = "messages:request"
    const val REQUEST_ACCEPT = "messages:request:accept"
    const val REQUEST_DELETE = "messages:request:delete"

    const val ACTIONS = "messages:actions"
    const val ACTIONS_MUTE = "messages:actions:mute"
    const val ACTIONS_PROFILE = "messages:actions:profile"
    const val ACTIONS_DELETE = "messages:actions:delete"
    const val ACTIONS_ERROR = "messages:actions:error"

    const val DEVICES = "messages:devices"
    fun device(id: String) = "messages:device:$id"
}
