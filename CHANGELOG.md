# Changelog

All notable changes to Trawl (called Dexter from 0.4.0 to 0.6.0, and Atlas Grab before that) are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Shift+click selects every file from the last clicked one to this one, in the popup and the gallery.
- Images, media and links inside web components (shadow DOM) are found.
- PDFs and other files shown inside the page with `<object>`, `<embed>` or `<iframe>` are found.
- Videos that load only on scroll (`data-src`) and images drawn inside SVG are found.
- Audio that loads only on scroll (`data-src`) is found.
- Backgrounds that load only on scroll (`data-bg`, `data-background`, `data-background-image`) are found.
- Links marked as downloads, such as `<a download="report.pdf" href="/export/123">`, are listed and saved under that name.
- Links to `.ppt`, OpenDocument, `.rtf`, `.tar` and `.gz` files are listed.

### Fixed

- Dropbox share links download the file instead of Dropbox's preview page.
- Video player pages that sites name in `og:video`, as YouTube and Vimeo do, are no longer listed as videos.
- In Firefox, images embedded in the page (`data:` addresses) can be downloaded.
- In Firefox, switching on the hover Save button can ask for site access.
- Downloads no longer fail when a file name holds control characters left behind by a wrongly encoded page.
- Files whose address has accented letters in the old single-byte form, such as `pr%FCfung.pdf`, keep their name and ending instead of becoming `document-1.bin`.
- Embedded BMP, TIFF, HEIC, M4A, FLAC and AAC files are saved with their own ending instead of .jpg or .mp3.
- Ctrl/⌘+Enter with a file focused no longer unselects that file just before downloading.
- The hover Save button saves the largest size listed in an image's `srcset`, not the small copy on screen.
- Sorting the gallery by name puts photo2 before photo10 and is no longer thrown off by the text after `?` in an address.
- Save as ZIP skips a file when the site answers with a web page, instead of saving that page under the file's name.
- Resized images, such as Next.js `/_next/image` addresses, are saved under their own name instead of `image.jpg`.
- A background image set on the page body itself is found.
- Links to Wikipedia file pages are no longer listed as images, and GitHub file links save the file, not the web page.
- On pages extensions may not read, the popup says so instead of "No media found".
- An image address like `/media/abc?format=png` is saved as `.png`, not `.jpg`.
- Inline SVG backgrounds are saved as working images.
- Images that a page only loads on scroll through `data-srcset` are found at their largest size.
- Downloads no longer fail when a file name in the address holds invisible characters or starts with `~`.
- An image served by an address such as `image.php?id=7` is saved as `.jpg`, not as `.php`.
- In the gallery, a ZIP that cannot be saved now says why instead of leaving the buttons stuck, and rescanning forgets files that left the page.
- The largest image is found when a page writes `srcset` without spaces after the commas.
- Repeated names stay unique, reserved Windows names are renamed, long names are cut between characters, and oversized zips are refused.

## [0.7.0] - 2026-12-26

### Changed
- **Renamed to Trawl.** The extension, its files and the repository are now called Trawl (github.com/Arax7X/trawl; the old address redirects). Release files are now `trawl-<version>.zip` and `trawl-firefox-<version>.zip`.
- The default download folder is now `Trawl/{domain}/{date}`. If you changed the folder in Settings, your choice is kept.
- The Firefox build has a new add-on ID, `trawl@arax7x.github.io`.

### Fixed
- Updating from Dexter removes Dexter's hover button script before adding Trawl's, so the button never appears twice.

## [0.6.0] - 2026-12-22

### Added
- **Copy links** in the gallery and the popup (⧉): copies the addresses of the selected items, or of everything shown if nothing is selected.
- **Export CSV** in the gallery: saves a spreadsheet with each item's address, type, size, description and where on the page it was found.

### Security
- Exported CSV cells that start with `=`, `+`, `-` or `@` are defused, so text from a web page can't run as a spreadsheet formula.

## [0.5.0] - 2026-12-21

### Added
- Firefox build (experimental, Firefox 140+): every release now ships `dexter-firefox-<version>.zip`, checked with Mozilla's add-on linter in CI.
- Chrome Web Store listing kit in `store/`: 1280×800 screenshots and a promo tile generated from the real extension, plus the description, permission justifications and privacy answers.

## [0.4.0] - 2026-12-21

### Changed
- Renamed from Atlas Grab to **Dexter**: the extension, the repository (github.com/Arax7X/dexter) and the default download folder (`Dexter/{domain}/{date}`). Your existing settings, including a custom folder, carry over.
- If you'd switched on the hover button, it keeps working after the update.

## [0.3.0] - 2026-12-21

### Added
- Optional hover **Save** button: hover over any large image on a page and save it in one click. It's off by default and switched on in Settings, which asks for site access only at that moment.
- Minimum image size setting for the hover button (default 120px).
- End-to-end tests for the hover button, including a check that clicks faked by a page's own scripts can't trigger downloads.

### Security
- The hover button lives in a closed shadow root and only reacts to real user clicks.
- The service worker only accepts save requests from Atlas Grab's own script running in a tab, and only for `http(s)` and image `data:` URLs.

## [0.2.0] - 2026-12-18

### Added
- Full keyboard support: cards are checkboxes you can reach with <kbd>Tab</kbd> and toggle with <kbd>Space</kbd> or <kbd>Enter</kbd>.
- Popup shortcuts: <kbd>/</kbd> to search, <kbd>Ctrl/⌘</kbd>+<kbd>A</kbd> to select all, <kbd>Ctrl/⌘</kbd>+<kbd>Enter</kbd> to download.
- Screen reader labels, live status updates and visible focus rings.
- End-to-end test suite that loads the real extension in Chrome.
- `npm run check` static checks and `npm run pack` for a Web Store ZIP.
- Release workflow that publishes a packaged ZIP for every version tag.
- Privacy policy, contributing guide, security policy and issue templates.

### Changed
- Respects the system "reduce motion" setting.

## [0.1.0] - 2026-12-18

### Added
- First release: page scanner, popup, gallery with ZIP export, and settings.

[Unreleased]: https://github.com/Arax7X/trawl/compare/v0.7.0...HEAD
[0.7.0]: https://github.com/Arax7X/trawl/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/Arax7X/trawl/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/Arax7X/trawl/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Arax7X/trawl/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/Arax7X/trawl/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Arax7X/trawl/releases/tag/v0.2.0
