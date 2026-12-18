# Kaohsiung Walk

**English** · [繁體中文](docs/README.zh-TW.md)

[Explore the 3D map](https://kaohsiung-walk.vercel.app/)

Walk around Central Park and the Xinkujue shopping district in Kaohsiung, Taiwan. Switch to a bird’s-eye view to explore zoning, or select a street sample to compare simulated sunlight hours and solar radiation.

## Frontend

Next.js App Router renders the React interface in `app/app/`. Tailwind CSS utilities complement the scene styles in `app/style.css`. After hydration, `SceneLoader` starts Three.js and the research tools run in a browser worker. Run `npm run build` and `npm run preview` for local static testing. For publication, use only the filtered output from `npm run package:vercel`.

## Run locally

Use Node.js 22.12 or later. From a fresh checkout, run

```sh
npm ci --omit=dev
npm run restore:web
npm run dev
```

`restore:web` downloads the processed scene from the live site and verifies each file against its SHA-256 checksum. Original GIS files, aerial imagery and building models are excluded.

## Controls

| Action | Key |
| --- | --- |
| Move | W A S D |
| Open the map and choose a destination | M |
| Open settings or close a dialog | Esc |

[Technical notes in Chinese](docs/technical-notes.md) · [Changelog](docs/CHANGELOG.md) · [Data credits](https://kaohsiung-walk.vercel.app/sources.html)

## License

Kaohsiung Walk’s original source code is licensed under the [GNU General Public License version 3 only](LICENSE) (`GPL-3.0-only`).

Third-party libraries, geographic data, imagery, and models retain their respective licenses. See [Data credits](https://kaohsiung-walk.vercel.app/sources.html) for data sources and attribution.
