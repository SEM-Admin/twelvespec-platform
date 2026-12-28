import {TwelveSpecContactLockup} from '../../../packages/website-ui/src/contact-brand';
function Arrow(){return <svg className="cl-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;}
export type ContactLandingProps={email:string;subject?:string;synthetic?:boolean};
/** Also rendered to the database-free Cloudflare contact-only asset bundle. */
export default function ContactLanding({email,subject='TwelveSpec project enquiry',synthetic=false}:ContactLandingProps){
 const mail=`mailto:${email}?subject=${encodeURIComponent(subject)}`;
 return <div className="cl-site">
  <a href="#project" className="cl-skip">Skip to project enquiries</a>
  {synthetic&&<div className="cl-preview" role="status">Preview · Synthetic contact details · No customer orders</div>}
  <header className="cl-header"><a href="/" className="cl-brand" aria-label="TwelveSpec home — Print, promo, apparel"><TwelveSpecContactLockup/></a><a className="cl-link" href={mail}>Let’s talk about your project <Arrow/></a></header>
  <main id="project">
   <section className="cl-hero"><div className="cl-copy"><p className="cl-eyebrow">YOUR BRAND. EVERY DETAIL.</p><h1>Good things<br/>start with<br/><em>your people.</em></h1><p className="cl-lead">Apparel for your team. Merchandise for your next moment. Print that brings it all together.</p><p className="cl-intro">Tell us what you have in mind. We’ll help you explore products, decoration and quantities, then prepare a quote for your review.</p><a className="cl-button" href={mail}>Request a quote <Arrow/></a><p className="cl-contact">Email your project to <a href={mail}>{email}</a></p></div>
    <div className="cl-mosaic" role="group" aria-label="Print, apparel and merchandise services"><article className="cl-tile cl-apparel"><span className="cl-tile-number">01 / PEOPLE</span><span className="cl-line-art" aria-hidden="true"><Arrow/></span><h2>Made for<br/>your team.</h2><p>Branded apparel &amp; headwear</p></article><article className="cl-tile cl-merch"><span className="cl-tile-number">02 / MOMENTS</span><h2>A thoughtful<br/>impression.</h2><p>Merchandise &amp; corporate gifts</p></article><article className="cl-tile cl-print"><span className="cl-tile-number">03 / DETAILS</span><h2>Put your<br/>brand in print.</h2><p>Marketing materials &amp; displays</p></article></div>
   </section>
   <section className="cl-process" aria-labelledby="cl-process-heading"><div><p className="cl-eyebrow">A CLEAR NEXT STEP</p><h2 id="cl-process-heading">From your idea<br/>to a reviewed plan.</h2></div><ol><li><span>01</span><div><h3>Share your brief.</h3><p>Send the products, quantities, artwork and delivery date you have in mind.</p></div></li><li><span>02</span><div><h3>We work through the details.</h3><p>We confirm options, decoration, availability and delivery requirements.</p></div></li><li><span>03</span><div><h3>You review the quote.</h3><p>Review the scope, price and artwork before making a commitment.</p></div></li></ol></section>
   <section className="cl-closing"><p className="cl-eyebrow">LET’S MAKE SOMETHING USEFUL.</p><h2>What’s next<br/>for your brand?</h2><a className="cl-button cl-button-light" href={mail}>Tell us about it <Arrow/></a><p>Company merchandise programs are arranged by invitation.<br/>Online ordering is not open on this page.</p></section>
  </main><footer className="cl-footer"><a href="/" className="cl-brand" aria-label="TwelveSpec home — Print, promo, apparel"><TwelveSpecContactLockup/></a><a href={mail}>Project, contact &amp; privacy enquiries: {email}</a><span>Thoughtful products. A clear process.</span></footer>
 </div>;
}
