import { FeedGrid } from "@/components/feed/feed-grid";
import { ProfileActions } from "./profile-actions";
import { ProfileAvatar } from "./profile-avatar";
import { ProfilePlaceholder } from "./profile-placeholder";
import { ProfileTabs, type ProfileTab } from "./profile-tabs";
import type { PostPreview, WriterProfile } from "@/lib/types";

export function WriterProfilePage({
  profile,
  posts,
  activeTab,
}: {
  profile: WriterProfile;
  posts: PostPreview[];
  activeTab: ProfileTab;
}) {
  return (
    <main className="min-h-screen bg-canvas px-4 pb-20 pt-8 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1120px]">
        <header className="flex flex-col gap-8 py-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-6 sm:flex-row">
            <ProfileAvatar />
            <div className="max-w-[520px]">
              <h1 className="text-[28px] font-bold leading-tight text-text">
                {profile.name}
              </h1>
              <p className="mt-1 text-sm text-text-muted">{profile.location}</p>
              <p className="mt-4 text-sm leading-[22px] text-body">{profile.bio}</p>

              <dl className="mt-6 grid max-w-[440px] grid-cols-3 gap-8 sm:gap-[70px]">
                {profile.stats.map((stat) => (
                  <div key={stat.label} className="flex flex-col">
                    <dt className="order-2 text-xs text-text-muted">{stat.label}</dt>
                    <dd className="order-1 mb-1 text-xl font-bold text-text">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="lg:pt-5">
            <ProfileActions />
          </div>
        </header>

        <div className="mt-6 h-px bg-text-muted/15" />
        <div className="mt-4">
          <ProfileTabs activeTab={activeTab} username={profile.username} />
        </div>

        <div className="mt-[26px]">
          {activeTab === "articles" && <FeedGrid posts={posts} />}
          {activeTab === "about" && (
            <ProfilePlaceholder
              title="About"
              description="A fuller writer biography and profile details will live here once the profile model is connected."
            />
          )}
          {activeTab === "bookmarks" && (
            <ProfilePlaceholder
              title="Bookmarks"
              description="Saved public reading lists and bookmarked articles will appear here later."
            />
          )}
        </div>
      </div>
    </main>
  );
}
