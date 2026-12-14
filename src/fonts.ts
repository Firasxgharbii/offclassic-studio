import localFont from "next/font/local";

const editorial = localFont({
  src: [
    {path:"../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2",style:"normal",weight:"400"},
    {path:"../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",style:"italic",weight:"400"},
  ],
  variable:"--editorial",
});
const display = localFont({
  src:"../node_modules/@fontsource/bodoni-moda/files/bodoni-moda-latin-400-normal.woff2",
  variable:"--display",
});
const body = localFont({
  src:"../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  weight:"200 800",
  variable:"--commercial",
});
const technical = localFont({
  src:"../node_modules/@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2",
  variable:"--technical",
  preload:false,
});

export const fonts=[editorial,display,body,technical].map(font=>font.variable).join(" ");
