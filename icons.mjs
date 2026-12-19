const paths={
 camera:'M3 6h12v12H3z M15 10l6-3v10l-6-3',
 upload:'M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 002 2h12a2 2 0 002-2v-5',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 save:'M6 3h12v18l-6-4-6 4z',play:'M6 4v16l13-8z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',
 prev:'M5 5v14m14-14L9 12l10 7z',next:'M19 5v14M5 5l10 7-10 7z',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 edit:'M15 5l4 4M4 20l4-1L21 6l-4-4L4 15z',
 activity:'M1 12h5l4-9 4 18 4-9h5',
 info:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M12 11v6m0-10v.3',
 focus:'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 11-16 0 8 8 0 1116 0M14 12a2 2 0 11-4 0 2 2 0 114 0',
 flag:'M5 21V4c5-5 9 4 15 0v10c-6 4-10-5-15 0',
 down:'M6 9l6 6 6-6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3',
 x:'M5 5l14 14M19 5L5 19',head:'M17 8a5 5 0 11-10 0 5 5 0 1110 0M4 21a8 6 0 0116 0',
 hip:'M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5',tilt:'M3 19h18M3 19L16 3M10 11q5 3 5 8'
}
export const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(n=>n.outerHTML=icon(n.dataset.i))
