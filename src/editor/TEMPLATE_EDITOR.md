# Template Editor (Fabric-compatible)

Mobile editor that loads/saves the same `fabricJSON` shape as Lotus Admin (web Fabric.js).

## Open the editor

From the app flow:
1. Templates → pick a template → **Use This Template**
2. Opens `TemplateEditorScreen` with `templateId`

Programmatic usage:

```tsx
import { TemplateEditorScreen } from '@/editor/TemplateEditorScreen';

<TemplateEditorScreen
  templateId="6a8d9c5b561c43215f957491" // omit to create blank POST
  initialSize="POST" // POST | STORY | BANNER | CUSTOM
  onBack={() => navigation.goBack()}
  onSaved={(template) => console.log('saved', template._id)}
/>
```

## API (uses `API_BASE_URL` + Bearer token)

| Method | Path |
|--------|------|
| GET | `/templates/:id` |
| POST | `/templates` |
| PUT | `/templates/:id` |
| GET | `/templates/media` |
| POST | `/templates/upload` (multipart field `image`) |
| DELETE | `/templates/media/:mediaId` |
| GET | `/categories` (falls back to unique template categories) |

Auth token is read from AsyncStorage session (`getAuthToken()`).

## Files

- `src/editor/TemplateEditorScreen.tsx` — UI (top bar, canvas, DESIGN/LAYERS)
- `src/editor/fabric-editor/FabricWebView.tsx` — RN ↔ Fabric bridge
- `src/editor/fabric-editor/fabric-html.ts` — Fabric.js canvas host
- `src/editor/fabric-editor/normalize.ts` — save payload matcher for web
- `src/editor/fabric-editor/types.ts` — shared types
- `src/api/templates-editor.ts` — API client

## Test checklist

- [ ] Open existing Ramnavmi template — layers/images/text appear
- [ ] Move object, change text color, change shape fill
- [ ] Upload image → appears on canvas with `https://` URL (no `blob:`)
- [ ] Reorder layers (↑/↓) — stacking updates
- [ ] Save → PUT `/templates/:id`
- [ ] Reopen same id on web admin — design matches
- [ ] Create blank POST: add circle + heading + image → Save → POST `/templates` → reopen
