// Original outlines in a shared 70-unit cap height, with a continuous ff crossbar.
const f = "M0 69h6V28H0v-2h6C6 12 12 5 22 5c5 0 8 2 8 6a4 4 0 1 1-8 0q2-5-3-4c-6 1-6 10-6 19h11v2H13v41h7v1H0Z";
const s = "M29 38h-1C26 20 6 24 6 34c0 11 26 9 26 24 0 13-16 16-27 11L2 71V56h1c3 21 24 15 24 6 0-11-25-9-25-24 0-11 12-16 24-11l3-2Z";
export default function Signature(){
  return <span className="signature">
    <svg viewBox="0 0 365 74" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M34 2C76 2 74 72 32 72S-8 2 34 2Zm0 2C5 4 5 70 32 70S61 4 34 4Z"/>
      <path transform="translate(65)" d={f}/>
      <path transform="translate(88 -3) scale(1 1.043)" d={f}/>
      <path d="M172 25h-1C165-10 124-2 124 37c0 42 41 42 48 10h1l-2 19C146 80 114 69 114 37c0-31 28-43 53-31l5-4Z"/>
      <path d="M176 4l13-3v68h6v1h-19v-1h6V5h-6Z"/>
      <path fillRule="evenodd" d="M201 35c0-11 31-17 31 3v25q0 9 6 3l1 1q-9 10-14-3c-10 14-27 8-27-3 0-12 14-12 27-17v-8c0-13-18-10-16-4a4.5 4.5 0 1 1-8 3Zm24 11c-12 4-20 4-20 14 0 11 12 12 20 1Z"/>
      <path transform="translate(238)" d={s}/>
      <path transform="translate(272)" d={s}/>
      <path d="M307 28l12-3v44h-12v-1h5V29h-5ZM311 11l4-5 4 5-4 5Z"/>
      <path d="M364 58C353 82 325 72 325 49c0-26 32-31 37-16 2 8-9 9-8 1 2-11-21-13-21 14 0 23 20 27 30 9Z"/>
    </svg>
    <span>Studio</span>
  </span>;
}
