"use client";

import { CoverImageField } from "./cover-image-field";
import { KeywordsField } from "./keywords-field";

export function ArticleSettingsSidebar({
  coverImageUrl,
  coverImageCredit,
  onCoverImageChange,
  onCoverImageCreditChange,
  keywords,
  onKeywordsChange,
}: {
  coverImageUrl: string | null;
  coverImageCredit: string | null;
  onCoverImageChange: (url: string | null) => void;
  onCoverImageCreditChange: (credit: string | null) => void;
  keywords: string[];
  onKeywordsChange: (keywords: string[]) => void;
}) {
  return (
    <aside className="hidden w-[280px] shrink-0 self-start p-5 md:sticky md:top-[136px] md:block">
      <h2 className="text-sm font-semibold text-text">Article Settings</h2>
      <div className="mb-4 mt-3 h-px bg-[#1E2837]" />

      <div className="mb-5">
        <CoverImageField
          coverImageUrl={coverImageUrl}
          coverImageCredit={coverImageCredit}
          onCoverImageChange={onCoverImageChange}
          onCoverImageCreditChange={onCoverImageCreditChange}
        />
      </div>

      <KeywordsField keywords={keywords} onKeywordsChange={onKeywordsChange} />
    </aside>
  );
}
