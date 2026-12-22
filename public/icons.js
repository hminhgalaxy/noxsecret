const icons={
 home:'M3 21V10l9-7 9 7v11h-7v-7h-4v7Z',
 explore:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2.5 5.5L8 16l2.5-5.5Z',
 save:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 pen:'M14 6l4 4M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15Z',
 left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',
 trend:'m2 17 7-7 4 4 9-10m-7 0h7v7',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M4 5h1m4 0h12M4 12h1m4 0h12M4 19h1m4 0h12',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 close:'M5 5l14 14M5 19 19 5',share:'M12 16V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 star:'m12 2 2.9 6.2L22 9l-5 5 1.3 7-6.3-3.4L5.7 21 7 14 2 9l7.1-.8z'
}
export const icon=(name,s=20)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85"><path d="'+icons[name]+'"/></svg>'
