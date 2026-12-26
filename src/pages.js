import { config } from './config.js';
import { esc } from './util.js';

// Policy text. It describes what this code really does; keep it true if you change behaviour.
export function staticPage(slug, lang) {
  const n = esc(config.siteName);
  const owner = esc(config.ownerName || '[owner name not set]');
  const mail = config.email ? `<a href="mailto:${esc(config.email)}">${esc(config.email)}</a>` : '[contact email not set]';
  const place = config.location ? (lang === 'hi' ? ` (${esc(config.location)})` : `, based in ${esc(config.location)}`) : '';
  const en = {
    about: `<p>${n} is an independent news blog about India, published in English and Hindi by ${owner}${place}.</p>
<h2>What we do</h2><p>We follow the day's public news, read the original reports and official statements, and write our own plain-language account of what happened and why it matters. Every story lists its sources.</p>
<h2>Contact</h2><p>Write to ${mail}.</p>`,
    'editorial-policy': `<p>This policy applies to every story on ${n}.</p>
<h2>Original writing</h2><p>Stories are written or substantially rewritten and checked by a person before publication. We do not republish other publishers' articles.</p>
<h2>Sourcing</h2><p>We link to the reports, documents or official statements we relied on. Where sources disagree or a fact is unconfirmed, we say so.</p>
<h2>Use of software</h2><p>Software collects headlines so that we can choose what to cover. It does not publish anything.</p>
<h2>Independence</h2><p>Advertising does not influence what we cover. Sponsored content, if any, is labelled.</p>`,
    corrections: `<p>If you find an error, email ${mail} with the link and the correct information.</p>
<p>We check each request. When we change a fact in a published story we update it and add a note saying what was corrected.</p>`,
    'privacy-policy': `<p>This policy explains what information ${n}, run by ${owner}, handles.</p>
<h2>Information you give us</h2><p>If you use the contact form we store your name, email address and message so that we can reply. Ask us at ${mail} to delete them.</p>
<h2>Server logs</h2><p>Our hosting provider may record IP addresses and browser details in server logs for security and operation.</p>
<h2>Usage and preferences</h2><p>We count how often each story is opened, without identifying you, to list popular stories. If you switch between light and dark mode, your browser remembers that choice on your device.</p>
<h2>Advertising and cookies</h2><p>We may show ads through Google AdSense.</p>
<ul><li>Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this and other websites.</li>
<li>Google's use of advertising cookies enables it and its partners to serve ads to you based on your visits to this site and other sites on the Internet.</li>
<li>You can opt out of personalised advertising in <a href="https://adssettings.google.com" rel="noopener">Google Ads Settings</a>. You can also opt out of some third-party vendors' cookies at <a href="https://www.aboutads.info" rel="noopener">aboutads.info</a>.</li></ul>
<p>See <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">how Google uses information from sites that use its services</a>.</p>
<h2>Children</h2><p>This site is not directed at children under 13 and we do not knowingly collect their information.</p>
<h2>Changes and contact</h2><p>We will post changes on this page. Questions: ${mail}.</p>`,
    terms: `<p>By using ${n} you agree to these terms.</p>
<h2>Our content</h2><p>Text written by ${n} may not be republished in full without permission. Short quotations with a link are welcome. Third-party names, marks and images belong to their owners.</p>
<h2>No warranty</h2><p>News changes quickly. We work to be accurate but give no guarantee, and we are not liable for decisions made on the basis of this site.</p>
<h2>Links</h2><p>We are not responsible for the content of external websites.</p>
<h2>Law</h2><p>These terms are governed by the laws of India.</p>`,
    disclaimer: `<p>${n} provides general news and information. It is not legal, medical, financial or other professional advice.</p>
<p>${n} is not affiliated with Google, Google News, any government body or the publishers we cite.</p>`,
    contact: `<p>For story tips, corrections or questions, use the form below or email ${mail}.</p>`,
  };
  const hi = {
    about: `<p>${n} भारत की खबरों का एक स्वतंत्र ब्लॉग है, जिसे ${owner}${place} अंग्रेज़ी और हिंदी में प्रकाशित करते हैं।</p>
<h2>हम क्या करते हैं</h2><p>हम दिन की खबरें देखते हैं, मूल रिपोर्ट और आधिकारिक बयान पढ़ते हैं, और आसान भाषा में अपने शब्दों में लिखते हैं कि क्या हुआ और क्यों मायने रखता है। हर खबर के साथ स्रोत दिए जाते हैं।</p>
<h2>संपर्क</h2><p>${mail} पर लिखें।</p>`,
    'editorial-policy': `<p>यह नीति ${n} की हर खबर पर लागू होती है।</p>
<h2>मौलिक लेखन</h2><p>हर खबर प्रकाशन से पहले किसी व्यक्ति द्वारा लिखी या पूरी तरह दोबारा लिखी और जाँची जाती है। हम दूसरे प्रकाशकों के लेख दोबारा प्रकाशित नहीं करते।</p>
<h2>स्रोत</h2><p>जिन रिपोर्टों, दस्तावेज़ों या बयानों पर हमने भरोसा किया, उनके लिंक देते हैं। जहाँ जानकारी पुष्ट नहीं है, हम यह बताते हैं।</p>
<h2>सॉफ़्टवेयर का उपयोग</h2><p>सॉफ़्टवेयर केवल सुर्खियाँ इकट्ठा करता है ताकि हम विषय चुन सकें। वह कुछ भी प्रकाशित नहीं करता।</p>
<h2>स्वतंत्रता</h2><p>विज्ञापन हमारी खबरों को प्रभावित नहीं करते। प्रायोजित सामग्री पर साफ़ लेबल होता है।</p>`,
    corrections: `<p>गलती दिखे तो लिंक और सही जानकारी के साथ ${mail} पर ईमेल करें।</p>
<p>हम हर अनुरोध की जाँच करते हैं। तथ्य बदलने पर खबर अपडेट करके सुधार का नोट जोड़ते हैं।</p>`,
    'privacy-policy': `<p>यह नीति बताती है कि ${owner} द्वारा संचालित ${n} कौन-सी जानकारी रखता है।</p>
<h2>आपकी दी हुई जानकारी</h2><p>संपर्क फ़ॉर्म से भेजा गया नाम, ईमेल और संदेश हम जवाब देने के लिए सहेजते हैं। इन्हें हटवाने के लिए ${mail} पर लिखें।</p>
<h2>सर्वर लॉग</h2><p>हमारा होस्टिंग प्रदाता सुरक्षा और संचालन के लिए IP पता और ब्राउज़र की जानकारी दर्ज कर सकता है।</p>
<h2>उपयोग और पसंद</h2><p>लोकप्रिय खबरें दिखाने के लिए हम गिनते हैं कि हर खबर कितनी बार खोली गई, आपकी पहचान किए बिना। लाइट या डार्क मोड की आपकी पसंद आपके डिवाइस पर ही सहेजी जाती है।</p>
<h2>विज्ञापन और कुकीज़</h2><p>हम Google AdSense के ज़रिए विज्ञापन दिखा सकते हैं।</p>
<ul><li>Google सहित तृतीय-पक्ष विक्रेता इस और अन्य वेबसाइटों पर आपकी पिछली विज़िट के आधार पर विज्ञापन दिखाने के लिए कुकीज़ का उपयोग करते हैं।</li>
<li>विज्ञापन कुकीज़ से Google और उसके साझेदार इस और अन्य साइटों पर आपकी विज़िट के आधार पर विज्ञापन दिखा पाते हैं।</li>
<li>आप <a href="https://adssettings.google.com" rel="noopener">Google Ads Settings</a> में वैयक्तिकृत विज्ञापन बंद कर सकते हैं, और <a href="https://www.aboutads.info" rel="noopener">aboutads.info</a> पर कुछ तृतीय-पक्ष कुकीज़ से बाहर निकल सकते हैं।</li></ul>
<p>देखें: <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">Google अपनी सेवाओं वाली साइटों से मिली जानकारी का उपयोग कैसे करता है</a>।</p>
<h2>बच्चे</h2><p>यह साइट 13 वर्ष से कम उम्र के बच्चों के लिए नहीं है और हम जान-बूझकर उनकी जानकारी नहीं लेते।</p>
<h2>बदलाव और संपर्क</h2><p>बदलाव इसी पेज पर प्रकाशित होंगे। सवाल: ${mail}।</p>`,
    terms: `<p>${n} का उपयोग करके आप इन शर्तों से सहमत होते हैं।</p>
<h2>हमारी सामग्री</h2><p>${n} का लिखा पूरा लेख बिना अनुमति दोबारा प्रकाशित न करें। लिंक के साथ छोटा उद्धरण दे सकते हैं। तृतीय-पक्ष नाम, चिह्न और तस्वीरें उनके मालिकों की हैं।</p>
<h2>कोई गारंटी नहीं</h2><p>खबरें तेज़ी से बदलती हैं। हम सटीक रहने की कोशिश करते हैं पर गारंटी नहीं देते।</p>
<h2>लिंक</h2><p>बाहरी वेबसाइटों की सामग्री के लिए हम ज़िम्मेदार नहीं हैं।</p>
<h2>कानून</h2><p>इन शर्तों पर भारत के कानून लागू होते हैं।</p>`,
    disclaimer: `<p>${n} सामान्य खबरें और जानकारी देता है। यह कानूनी, चिकित्सा, वित्तीय या अन्य पेशेवर सलाह नहीं है।</p>
<p>${n} का Google, Google News, किसी सरकारी संस्था या उद्धृत प्रकाशकों से कोई संबंध नहीं है।</p>`,
    contact: `<p>खबर के सुझाव, सुधार या सवाल के लिए नीचे का फ़ॉर्म भरें या ${mail} पर ईमेल करें।</p>`,
  };
  return (lang === 'hi' ? hi : en)[slug];
}
