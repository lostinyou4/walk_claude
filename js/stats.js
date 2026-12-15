/* Visit stats with GoatCounter (https://www.goatcounter.com): page views, plus a count each time something marked
   data-goatcounter-click is clicked (the sign-up pills and buttons). No cookies and no personal data, so no consent
   banner is needed.
   Off until CODE is set: sign up for free, then put the site code here — 'nomad' for https://nomad.goatcounter.com.
   Only the published https site is counted, never the local server. */
{
  const CODE = '';
  if (CODE && location.protocol === 'https:') {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.dataset.goatcounter = `https://${CODE}.goatcounter.com/count`;
    document.head.append(s);
  }
}
