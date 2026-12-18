# Changelog

## [1.6.2]

- Fixed the standalone bundle failing to render with "Cannot read properties of undefined (reading 'center')" by upgrading `react-map-gl` to `^8.1.3`, which supports MapLibre GL JS 6 [#107](https://github.com/aws-geospatial/address-form-sdk-js/pull/107)
- Upgraded `@vanilla-extract/css` to 1.21.3 to drop a vulnerable `deepmerge` [#101](https://github.com/aws-geospatial/address-form-sdk-js/pull/101)
- Updated development dependencies, including fixes for Dependabot security alerts [#103](https://github.com/aws-geospatial/address-form-sdk-js/pull/103), [#105](https://github.com/aws-geospatial/address-form-sdk-js/pull/105), [#106](https://github.com/aws-geospatial/address-form-sdk-js/pull/106)

## [1.6.1]

- Upgraded `maplibre-gl` from 5.x to 6.x (`^6.8.0`) to fix CVE-2026-85061 / GHSA-jrc7-96c5-q579, a critical XSS sanitizer bypass in MapLibre's `DOM.sanitize()`
- Added the MapLibre worker files required by the standalone CDN bundle
- MapLibre GL JS 6 requires WebGL2, is published as ESM only, and targets ES2022
- `Map` props now expose MapLibre 6 types; applications that depend directly on `maplibre-gl` should upgrade to 6.x
- Updated development and build dependencies, including fixes for Dependabot security alerts

## [1.6.0]

- Add `centerBounds` prop to constrain addresses within a supported region

## [1.5.0]

- Replace draggable marker with center-fixed map panning UX
- Add tooltip to disabled locate button and warning notification for no results
- Support optional client prop and transformRequest for map authentication

## [1.4.1]

- Fixed 9 security vulnerabilities in dependencies
- Updated `fast-xml-parser` dependency
- Fixed default map zoom to prevent 3D globe view

## [1.4.0]

- Country code filtering now accepts both alpha-2 and alpha-3 formats (e.g., "US" or "USA")
- Updated `@smithy/config-resolver` dependency
- Updated `lodash` dependency
