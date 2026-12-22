// Vector illustrations are intentionally text-free, so they never reveal a Russian answer.
export const scenes = {
  apple:
    '<path d="M178 92q15-35 43-24-5 29-35 28" fill="#54896b"/><path d="M183 104c-52-44-104 6-77 64 20 48 52 64 75 43 28 24 64-4 79-52 18-55-31-96-77-55" fill="#d45c4b"/><path d="M180 106q-5-27 4-39" stroke="#705044" stroke-width="9" fill="none"/>',
  book: '<path d="M83 90q48-26 97 3v127q-49-27-97-3z" fill="#f9faf5" stroke="#678b91" stroke-width="7"/><path d="M180 93q49-29 97-3v127q-48-24-97 3z" fill="#fffdf3" stroke="#678b91" stroke-width="7"/><path d="M180 93v127" stroke="#d5b182" stroke-width="5"/>',
  cup: '<path d="M109 103h125v69q0 50-62 50t-63-50z" fill="#6f9fa1"/><path d="M235 115h17q49 3 19 47l-37 11" fill="none" stroke="#6f9fa1" stroke-width="15"/><ellipse cx="172" cy="103" rx="62" ry="11" fill="#cde2df"/><path d="M149 77q-14-18 1-33m38 33q-13-17 1-33" stroke="#c6b8a7" stroke-width="6" fill="none"/>',
  house:
    '<path d="M67 127l113-83 113 83" fill="#c86b58" stroke="#c86b58" stroke-width="15" stroke-linejoin="round"/><path d="M89 125h181v121H89z" fill="#f3d7a4"/><path d="M159 168h43v78h-43z" fill="#6c8b8d"/><path d="M109 150h29v32h-29zm112 0h29v32h-29z" fill="#f7fafb" stroke="#6c8b8d" stroke-width="4"/>',
  clock:
    '<circle cx="180" cy="148" r="90" fill="#fffdf8" stroke="#63868b" stroke-width="12"/><path d="M180 83v65h55" stroke="#c56351" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="180" cy="148" r="8" fill="#c56351"/>',
  bicycle:
    '<circle cx="102" cy="187" r="49" fill="none" stroke="#48646b" stroke-width="8"/><circle cx="262" cy="187" r="49" fill="none" stroke="#48646b" stroke-width="8"/><path d="M102 187l48-90 52 90H102l116-71 44 71-35-109h-28m-69 18h43" fill="none" stroke="#cb6a53" stroke-width="8" stroke-linejoin="round"/>',
  cat: '<path d="M122 116l-6-59 49 31q19-5 37 0l47-31-5 61q34 60-13 96-51 37-99-1-44-36-10-97" fill="#d6aa77"/><ellipse cx="152" cy="143" rx="7" ry="12" fill="#344f54"/><ellipse cx="211" cy="143" rx="7" ry="12" fill="#344f54"/><path d="M171 168l11 9 11-9" fill="#a16560"/><path d="M182 178v13m-28-22-50-7m51 21-50 7m102-22 49-7m-49 22 48 8" stroke="#80644f" stroke-width="4" fill="none"/>',
  umbrella:
    '<path d="M65 146a115 115 0 0 1 230 0q-26-23-57 0-28-23-58 0-30-23-57 0-31-23-58 0" fill="#698f9a"/><path d="M180 53v171q0 33 28 17" fill="none" stroke="#b96c56" stroke-width="8" stroke-linecap="round"/><path d="M180 32v20" stroke="#b96c56" stroke-width="7"/>',
  train:
    '<rect x="91" y="58" width="178" height="161" rx="30" fill="#6c969a"/><rect x="112" y="85" width="136" height="61" rx="8" fill="#e0edf0"/><circle cx="126" cy="182" r="12" fill="#f6d49a"/><circle cx="234" cy="182" r="12" fill="#f6d49a"/><path d="M127 219l-29 44m135-44 29 44m-144-20h124" stroke="#596c71" stroke-width="8"/>',
  tree: '<path d="M180 134v112m0-54-31-28m31 7 30-33" stroke="#9b7655" stroke-width="14"/><path d="M103 143q-37-49 13-77 6-55 60-33 48-20 69 29 55 13 27 70-39 39-83 12-51 33-86-1" fill="#729c72"/>',
};
export function sceneSvg(scene) {
  if (!Object.hasOwn(scenes, scene))
    throw new Error("Tranh minh họa không hợp lệ.");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280"><rect width="360" height="280" rx="22" fill="#f6f0e6"/><ellipse cx="180" cy="252" rx="113" ry="9" fill="#e7dece"/>${scenes[scene]}</svg>`;
}
