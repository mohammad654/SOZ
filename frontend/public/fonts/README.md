# The fonts of Soz Publishing

The sixteen `.woff2` files here are copied from `@fontsource`, version 5.3.1 of each package, and
are served from this folder so no request ever goes to Google (R9, privacy). The packages
themselves are not a dependency of the site: nothing imports them, and the files never change
under their own name.

| File | Package | Licence |
| --- | --- | --- |
| `bodoni-moda-*` | `@fontsource/bodoni-moda` | `LICENSE-bodoni-moda.txt` (SIL OFL 1.1) |
| `open-sans-*` | `@fontsource/open-sans` | `LICENSE-open-sans.txt` (SIL OFL 1.1) |
| `amiri-*` | `@fontsource/amiri` | `LICENSE-amiri.txt` (SIL OFL 1.1) |
| `noto-naskh-arabic-*` | `@fontsource/noto-naskh-arabic` | `LICENSE-noto-naskh-arabic.txt` (SIL OFL 1.1) |
| `poppins-*` | `@fontsource/poppins` | `LICENSE-poppins.txt` (SIL OFL 1.1) |

To bring in a newer cut of a face:

```
npm install --no-save @fontsource/<package>@<version>
cp node_modules/@fontsource/<package>/files/<face>.woff2 public/fonts/
cp node_modules/@fontsource/<package>/LICENSE public/fonts/LICENSE-<package>.txt
npm uninstall @fontsource/<package>
```

Then check the `@font-face` blocks and the `unicode-range` lines in `src/styles.css`, and the two
faces preloaded in `src/index.html`.
