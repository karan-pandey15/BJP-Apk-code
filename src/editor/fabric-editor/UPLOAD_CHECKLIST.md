# Template media upload checklist

## Upload
- [ ] Tap **PNG / JPG / SVG** upload box
- [ ] Pick a JPG/PNG → progress shows 0–100%
- [ ] Response returns Cloudinary `https://…` `url`
- [ ] Thumbnail appears in media grid
- [ ] Image is placed on canvas using HTTPS url only
- [ ] Save is blocked while upload is in progress

## Library
- [ ] Refresh loads `GET /templates/media`
- [ ] Tap grid item adds that HTTPS url to canvas (no re-upload)
- [ ] Delete uses `encodeURIComponent(mediaId)` and removes item

## Save safety
- [ ] Template save payload contains no `file://` or `blob:` image srcs
- [ ] Failed upload shows server `message` and does not leave a local preview on canvas
