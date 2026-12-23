'use client';

import { Popover } from '@pin-plate/ui';
import type { Post } from '../types/post';
import { formatVisitedOn } from '../utils/visitComparison';
import PostDetailContent from './PostDetailContent';
import * as styles from './styles/PostDetailModal.styles.css';

interface ReviewCardProps {
  post: Post;
  onEdit: () => void;
  onDelete: () => void;
  sectionRef: (node: HTMLElement | null) => void;
  visitNumber: number | null;
}

export const ReviewCard = ({
  post,
  onEdit,
  onDelete,
  sectionRef,
  visitNumber,
}: ReviewCardProps) => {
  const formattedVisitDate = formatVisitedOn(post.visited_on);
  const headingId = `visit-heading-${post.id}`;
  const visitHeading =
    visitNumber === null
      ? `방문 기록 · ${formattedVisitDate}`
      : `${visitNumber}번째 방문 · ${formattedVisitDate}`;

  return (
    <section
      ref={sectionRef}
      data-post-id={post.id}
      className={styles.reviewPanel}
      tabIndex={-1}
      aria-labelledby={headingId}
    >
      <div className={styles.reviewPanelInner}>
        <PostDetailContent
          post={post}
          metaSlot={
            <>
              <h3 id={headingId} className={styles.reviewCardHeading}>
                {visitHeading}
              </h3>
              <div className={styles.reviewMetaActions}>
                <Popover>
                  <Popover.Trigger>⋮</Popover.Trigger>
                  <Popover.Menu>
                    <Popover.Item onClick={onEdit}>수정하기</Popover.Item>
                    <Popover.Item onClick={onDelete}>삭제하기</Popover.Item>
                  </Popover.Menu>
                </Popover>
              </div>
            </>
          }
        />
      </div>
    </section>
  );
};

ReviewCard.displayName = 'ReviewCard';
