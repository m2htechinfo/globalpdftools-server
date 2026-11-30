import type { ReactNode } from 'react';
import { useSeo } from '../lib/seo';
import type { SiteConfig } from '../lib/config';

const Page = ({ title, children }: { title: string; children: ReactNode }) => {
  useSeo(`${title} – Global PDF Tools`, title);
  return <article className="max-w-3xl mx-auto px-4 py-12 space-y-4 leading-relaxed [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-6 [&_ul]:list-disc [&_ul]:pl-6"><h1 className="text-3xl font-extrabold">{title}</h1>{children}</article>;
};

export const About = ({ config }: { config: SiteConfig }) => <Page title="About"><p>{config.siteName} is a free document utility by {config.brand}. It helps students, job seekers, shop owners and CSC operators handle PDFs, photos and form documents quickly and privately.</p><p>Most tools work entirely inside your browser or the desktop app. Some conversions (Office formats, PDF/A, password protection) use our server, which deletes files immediately after processing.</p><p>{config.siteName} is not a government website and does not verify or issue any official document.</p></Page>;

export const Contact = ({ config }: { config: SiteConfig }) => <Page title="Contact"><p>{config.brand}</p><p>For support, feedback or business enquiries, please contact the centre directly. (The administrator can set contact details in Admin → Branding.)</p></Page>;

export const Privacy = () => <Page title="Privacy Policy">
  <h2>Files</h2><ul><li>Tools marked “Runs on your device” never upload your files.</li><li>Tools marked “Uses secure server” upload the file over HTTPS to a private temporary folder. It is deleted automatically right after processing, including when an error occurs, and is never publicly accessible.</li><li>Uploaded files are never cached by the app’s offline storage.</li><li>We do not keep copies of Aadhaar, PAN or any identity documents.</li></ul>
  <h2>Usage statistics</h2><p>We count how many times each tool is opened (tool name and date only). No file names, contents or personal information are recorded.</p>
  <h2>AI tools</h2><p>Optional AI tools send extracted text to a third-party AI provider configured by the site owner. Avoid using them with sensitive documents.</p>
  <h2>Cookies</h2><p>Only your language and theme preference are saved in your browser’s local storage.</p></Page>;

export const Terms = () => <Page title="Terms of Use"><ul><li>The service is free and provided “as is” without warranty.</li><li>Only process documents you own or are authorised to handle. Do not use the unlock tool on files you have no right to open.</li><li>Do not use the tools to forge, alter or misrepresent official documents.</li><li>Always check the output before submitting it to any authority.</li></ul></Page>;
