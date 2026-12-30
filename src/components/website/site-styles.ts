/**
 * Website layout that depends on the screen width. React Native styles have
 * no media queries, and measuring the width in JavaScript would make the
 * static HTML differ from the first render in the browser. So website
 * elements carry a data-site attribute (siteMark) and this stylesheet, in
 * every page's <head> (app/+html.tsx), lays them out before any script runs.
 *
 * !important is needed only where a react-native-web class already sets the
 * same property: display, align-items, and the margin and padding every View
 * resets to 0.
 * Motion is decoration only: nothing is hidden when an animation cannot run,
 * and Reduce Motion turns all of it off.
 */
export const SITE_STYLESHEET = `
html:has([data-site~="page"]),body:has([data-site~="page"]){background-color:#FFFFFF}
[data-site~="shell"]{width:100%;max-width:1240px;margin-left:auto!important;margin-right:auto!important;padding-left:clamp(16px,4vw,40px)!important;padding-right:clamp(16px,4vw,40px)!important}
[data-site~="nav"]{display:none!important}
[data-site~="mega"]{font-size:clamp(46px,10.4vw,150px)!important;line-height:.9!important;letter-spacing:-0.05em!important;text-transform:uppercase}
[data-site~="big"]{font-size:clamp(32px,5vw,64px)!important;line-height:1!important;letter-spacing:-0.04em!important;text-transform:uppercase}
[data-site~="intro"]{display:grid!important;grid-template-columns:minmax(0,1fr);gap:24px;align-items:end}
[data-site~="band"]{aspect-ratio:4/3}
[data-site~="lead"]{font-size:clamp(16px,0.9rem + 0.4vw,19px)!important;line-height:1.55!important}
[data-site~="marquee"]{overflow:hidden}
[data-site~="track"]{width:max-content;animation:meyalo-marquee 38s linear infinite}
[data-site~="grid"]{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;align-items:stretch!important}
[data-site~="features"]{display:grid!important;grid-template-columns:minmax(0,1fr);gap:16px;align-items:stretch!important}
[data-site~="pair"]{display:grid!important;grid-template-columns:minmax(0,1fr);gap:20px}
[data-site~="steps"]{display:grid!important;grid-template-columns:minmax(0,1fr);gap:clamp(24px,3vw,40px)}
[data-site~="tile"]{text-decoration:none;transition:border-color .15s ease,transform .2s ease}
[data-site~="tile"]:hover{border-color:var(--meyalo-primary)!important;transform:translateY(-3px)}
[data-site~="tile"]:focus-visible{outline:2px solid var(--meyalo-focus-ring);outline-offset:2px}
@keyframes meyalo-marquee{to{transform:translateX(-50%)}}
@keyframes meyalo-reveal{from{opacity:0;transform:translateY(24px)}}
@supports (animation-timeline:view()){
[data-site~="reveal"]{animation:meyalo-reveal linear both;animation-timeline:view();animation-range:entry 0% entry 40%}
}
@media (min-width:600px){[data-site~="band"]{aspect-ratio:16/9}[data-site~="features"]{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1100px){[data-site~="features"]{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (min-width:760px){[data-site~="nav"]{display:flex!important}}
@media (min-width:900px){
[data-site~="intro"]{grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr)}
[data-site~="band"]{aspect-ratio:21/8}
[data-site~="pair"]{grid-template-columns:repeat(2,minmax(0,1fr))}
[data-site~="steps"]{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media (prefers-reduced-motion:reduce){
[data-site~="track"],[data-site~="reveal"]{animation:none}
[data-site~="tile"]{transition:none}
}
`;

/** Marks a view for SITE_STYLESHEET, with one or more names (the CSS matches
 *  whole words, so `siteMark('grid', 'reveal')` gets both). One call per
 *  element: a second spread dataSet prop would replace the first. Spread it
 *  on a View: components such as Stack do not pass unknown props on.
 *  react-native-web renders `dataSet` as data-* attributes; React Native's
 *  types do not list it. */
export function siteMark(...names: string[]): object {
  return { dataSet: { site: names.join(' ') } };
}

/** The root of a website page: always the light palette whatever the system
 *  theme (theme/css-vars, [data-theme="light"]). One dataSet object, because
 *  a second spread dataSet prop would replace the first. */
export const sitePage: object = { dataSet: { theme: 'light', site: 'page' } };
