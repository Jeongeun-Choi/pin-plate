import type { ReactNode } from 'react';
import * as styles from './styles/PostDetailModal.styles.css';
import type { Post } from '../types/post';
import { TagChip } from '@pin-plate/ui';
import { getTagLabel } from '../constants/tags';
import { PostImageCarousel } from './PostImageCarousel';

interface IPostDetailContentProps {
  post: Post;
  metaSlot?: ReactNode;
}

export default function PostDetailContent({
  post,
  metaSlot,
}: IPostDetailContentProps) {
  return (
    <div className={styles.detailLayout}>
      <PostImageCarousel
        imageUrls={post.image_urls}
        placeName={post.place_name}
      />

      {/* Content */}
      <div className={styles.content}>
        {metaSlot ? (
          <div className={styles.reviewMetaRow}>{metaSlot}</div>
        ) : null}

        {/* Title & Rating */}
        <div className={styles.titleRow}>
          <div className={styles.title}>
            {post.place_name ?? '장소 없는 기록'}
          </div>
          {post.rating !== null ? (
            <div
              className={styles.ratingBadge}
              aria-label={`별점 ${post.rating.toFixed(1)}점`}
            >
              <span className={styles.starIcon} aria-hidden="true">
                ★
              </span>
              <span>{post.rating.toFixed(1)}</span>
            </div>
          ) : null}
        </div>

        {/* Address */}
        {post.place_name !== null ? (
          <div className={styles.infoRow}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>{post.address}</span>
          </div>
        ) : null}

        {/* Description */}
        {post.content && (
          <div className={styles.descriptionBox}>{post.content}</div>
        )}

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className={styles.tagList}>
            {post.tags.map((id) => (
              <TagChip key={id} label={getTagLabel(id)} selected readonly />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
