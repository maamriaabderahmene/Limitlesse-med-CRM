# Social Media Posts — Feature Plan

## Goal

A "Social Media" area in BizTrack where all users can browse posts, users can create
posts with image uploads + caption and see a live Facebook-style preview, posts must be
reviewed before being published to Facebook, published posts are immutable, each post
keeps a full version history, and only the author can edit.

## Pages

| Route | Page | Layout |
|---|---|---|
| `/social` | Feed / to-do list | Two-pane: **left = comments**, **right = live post** |
| `/social/new` | Create post | Two-pane: **left = form** (upload images + caption), **right = live preview** |
| `/social/[postId]` | Post detail | Single post, **version history timeline** (all versions), edit gated to author |

## Workflow & Statuses

```
DRAFT ──submit──▶ IN_REVIEW ──approve + publish──▶ PUBLISHED (immutable)
   ▲                  │
   └────reject────────┘   (back to DRAFT, editable)
```

- **DRAFT**: created by any user. Stored as version 1.
- **IN_REVIEW**: author submits; content is frozen for that version (reviewers see exactly what will be posted).
- **PUBLISHED**: reviewer publishes to Facebook (records Facebook URL / post id, timestamp, reviewedBy). **No edits allowed.**
- Each edit while in `DRAFT` appends a new **version** (an incremented snapshot of caption + images).
- The post's overall status = status of its latest version.

## Roles / Permissions

| Action | Who |
|---|---|
| View feed + details | All authenticated users (ADMIN, CC, COMMERCIAL) |
| Create post | All authenticated (toggle: restrict to COMMERCIAL + ADMIN if desired) |
| Edit post (add version) | **Post author only, and only while status is DRAFT** |
| Submit for review | Post author |
| Approve & publish | ADMIN (reviewer) — or review by any COMMERCIAL if preferred |
| Comment on posts | All authenticated users |
| Delete own comment | Comment author |

## Data Model — `models/SocialPost.ts`

```
SocialPost {
  postId: string (nanoid, unique)
  title?: string
  createdBy: ObjectId -> User
  versions: [
    {
      versionNumber: number,
      caption: string,
      images: string[] (Cloudinary URLs),
      status: DRAFT | IN_REVIEW | PUBLISHED,
      submittedAt?: Date,
      reviewedBy?: ObjectId -> User,
      reviewNote?: string,
      publishedAt?: Date,
      facebookUrl?: string,
      facebookPostId?: string,
      createdAt: Date  // when this version was saved/committed
    }
  ]
  timestamps: true
}

SocialPostComment {
  postId: ObjectId -> SocialPost,
  authorId: ObjectId -> User,
  text: string,
  createdAt, updatedAt
}
```

Indexes: `{ createdBy: 1, createdAt: -1 }`, `{ 'versions.status': 1, createdAt: -1 }`, `{ postId: 1 }` unique.

Add enums to `types/index.ts`: `SocialPostStatus { DRAFT, IN_REVIEW, PUBLISHED }`.

## API Routes

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/social` | GET | Paginated feed, filter by status |
| `/api/social` | POST | Create post (draft, version 1) |
| `/api/social/[postId]` | GET | Post detail + all versions (populate author) |
| `/api/social/[postId]` | PATCH | **Author only, DRAFT only** — save edit (appends new version) or update metadata |
| `/api/social/[postId]/submit` | POST | **Author only** — DRAFT → IN_REVIEW |
| `/api/social/[postId]/review` | POST | **ADMIN** — approve & publish (IN_REVIEW → PUBLISHED, stores facebookUrl) or reject (back to DRAFT) |
| `/api/social/[postId]/comments` | GET / POST | List / add comments |
| `/api/social/[postId]/comments/[commentId]` | DELETE | Author or ADMIN deletes own comment |

Guards: `requireRole(...)` / `requireAuth` from `lib/utils/roleGuard.ts`; response helpers
`successResponse` / `errorResponse` from `lib/utils/apiResponse.ts`. Reuse `lib/db.ts`,
`psnano`/`nanoid` for IDs, and `apiFetch` + `@tanstack/react-query` on the client like the rest of the app.

## Frontend Structure

```
app/(dashboard)/social/
  page.tsx                    # Feed: two-pane (comments left, live post right)
  new/page.tsx                # Create: two-pane (form left, live preview right)
  [postId]/page.tsx           # Detail: version history + edit (author only, DRAFT only)
  components/
    StatusBadge.tsx
    LivePostPreview.tsx       # Facebook-style card renderer (caption, images, author, time) — reused everywhere
    PostForm.tsx              # Image upload (/api/upload, reuse product pattern) + caption fields
    CommentThread.tsx
    CommentBox.tsx
    VersionTimeline.tsx       # All versions with status chips + who/when
    SocialFeedList.tsx        # Right-pane post selector in feed
  hooks/
    useSocialPosts.ts
    useSocialPost.ts
    usePostComments.ts
```

## Integration Points

1. **Routing/ACL** — `middleware.ts`: add `/social` to `ROUTE_ACL` for all three roles.
2. **Sidebar** — `components/layout/Sidebar.tsx`: add `{ key: 'nav.social', href: '/social', icon: Megaphone, roles: ['ADMIN','CC','COMMERCIAL'] }`.
3. **i18n** — add `nav.social` (+ status/comments labels) to `public/locales/{en,fr,ar}/global.json`.
4. **Query keys** — add `QK.social.*` to `lib/queryKeys.ts`.
5. **Audit** — add `AuditAction` values (`SOCIAL_POST_CREATE`, `SOCIAL_POST_SUBMIT`, `SOCIAL_POST_PUBLISH`, `SOCIAL_POST_EDIT`, `SOCIAL_COMMENT_CREATE`) and `AuditLog` emits where relevant (optional, follow existing `lib/audit.ts`).

## Publish / Facebook Integration (out of scope for v1)

v1 stores `facebookUrl` + `facebookPostId` manually entered by the reviewer at publish time.
A real Facebook Graph API integration (access token, posting images to the page album) can be
added later as a follow-up; the model fields and route shape are already in place for it.

## Tests

Follow existing `__tests__` conventions (supertest + vitest):
- Create / validate required fields (caption or ≥1 image).
- Author-only edit rule + DRAFT-only rule.
- Submit → review → publish immutable guard (`PATCH` on PUBLISHED → 403).
- Version numbering increments on each save.
- Comment create/list/delete.

## Verification

- `pnpm lint`, `pnpm test`, `pnpm build`.
- `graphify update .` after implementation.