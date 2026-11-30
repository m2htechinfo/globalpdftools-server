/**
 * Tool registry. `status` is honest about where a tool runs:
 *  - 'browser' : processed entirely on the device (works offline / in desktop app)
 *  - 'server'  : needs the backend (LibreOffice / qpdf / Ghostscript); shows a clear notice when backend is unreachable
 *  - 'ai'      : needs backend + AI provider key; shows "AI Service Not Configured" otherwise
 */
export type Category = 'organize' | 'compress' | 'convert' | 'edit' | 'security' | 'ocr' | 'utility' | 'csc' | 'image' | 'ai';
export type Status = 'browser' | 'server' | 'ai';

export interface ToolDef {
  id: string;             // also the URL slug: /tools/:id
  category: Category;
  icon: string;           // lucide icon name
  en: [string, string];   // [name, description]
  hi: [string, string];
  status: Status;
  popular?: boolean;
  accept: string[];       // validated kinds
  multiple?: boolean;
}

const PDF = ['application/pdf'];
const IMG = ['image/jpeg', 'image/png', 'image/webp'];

export const TOOLS: ToolDef[] = [
  // ORGANIZE
  { id: 'merge-pdf', category: 'organize', icon: 'Combine', en: ['Merge PDF', 'Combine multiple PDFs into one file in any order.'], hi: ['PDF जोड़ें', 'कई PDF को एक फ़ाइल में जोड़ें।'], status: 'browser', popular: true, accept: PDF, multiple: true },
  { id: 'split-pdf', category: 'organize', icon: 'Scissors', en: ['Split PDF', 'Split by every page, by ranges, or every N pages.'], hi: ['PDF अलग करें', 'हर पेज या रेंज के अनुसार PDF बाँटें।'], status: 'browser', popular: true, accept: PDF },
  { id: 'extract-pages', category: 'organize', icon: 'FileOutput', en: ['Extract Pages', 'Pull selected pages into a new PDF.'], hi: ['पेज निकालें', 'चुने हुए पेज नई PDF में निकालें।'], status: 'browser', accept: PDF },
  { id: 'delete-pages', category: 'organize', icon: 'FileMinus', en: ['Delete Pages', 'Remove pages you don’t need.'], hi: ['पेज हटाएँ', 'अनचाहे पेज हटाएँ।'], status: 'browser', accept: PDF },
  { id: 'rotate-pdf', category: 'organize', icon: 'RotateCw', en: ['Rotate PDF', 'Rotate all or selected pages.'], hi: ['PDF घुमाएँ', 'सभी या चुने पेज घुमाएँ।'], status: 'browser', popular: true, accept: PDF },
  { id: 'rearrange-pages', category: 'organize', icon: 'ArrowDownUp', en: ['Rearrange Pages', 'Drag thumbnails to reorder pages.'], hi: ['पेज क्रम बदलें', 'थंबनेल खींचकर क्रम बदलें।'], status: 'browser', accept: PDF },
  { id: 'add-page-numbers', category: 'organize', icon: 'Hash', en: ['Add Page Numbers', 'Number pages with position and format.'], hi: ['पेज नंबर जोड़ें', 'पेजों पर नंबर लगाएँ।'], status: 'browser', accept: PDF },
  { id: 'duplicate-pages', category: 'organize', icon: 'Copy', en: ['Duplicate Pages', 'Repeat chosen pages in place.'], hi: ['पेज डुप्लिकेट', 'चुने पेज दोहराएँ।'], status: 'browser', accept: PDF },
  // COMPRESS
  { id: 'compress-pdf', category: 'compress', icon: 'Minimize2', en: ['Compress PDF', 'Basic, strong, custom or target-size compression with preview.'], hi: ['PDF छोटा करें', 'PDF का साइज़ कम करें।'], status: 'browser', popular: true, accept: PDF },
  // CONVERT
  { id: 'pdf-to-jpg', category: 'convert', icon: 'FileImage', en: ['PDF to JPG', 'Turn each page into a JPG image.'], hi: ['PDF से JPG', 'हर पेज को JPG बनाएँ।'], status: 'browser', popular: true, accept: PDF },
  { id: 'pdf-to-png', category: 'convert', icon: 'Image', en: ['PDF to PNG', 'Turn each page into a PNG image.'], hi: ['PDF से PNG', 'हर पेज को PNG बनाएँ।'], status: 'browser', accept: PDF },
  { id: 'jpg-to-pdf', category: 'convert', icon: 'FilePlus2', en: ['JPG to PDF', 'Convert JPG photos into a PDF.'], hi: ['JPG से PDF', 'JPG फोटो को PDF बनाएँ।'], status: 'browser', popular: true, accept: ['image/jpeg', 'image/webp'], multiple: true },
  { id: 'png-to-pdf', category: 'convert', icon: 'FilePlus', en: ['PNG to PDF', 'Convert PNG images into a PDF.'], hi: ['PNG से PDF', 'PNG को PDF बनाएँ।'], status: 'browser', accept: ['image/png'], multiple: true },
  { id: 'pdf-to-word', category: 'convert', icon: 'FileText', en: ['PDF to Word', 'Convert PDF to editable DOCX (server).'], hi: ['PDF से Word', 'PDF को DOCX बनाएँ।'], status: 'server', popular: true, accept: PDF },
  { id: 'word-to-pdf', category: 'convert', icon: 'FileType', en: ['Word to PDF', 'DOC/DOCX to PDF via LibreOffice.'], hi: ['Word से PDF', 'DOC/DOCX को PDF बनाएँ।'], status: 'server', popular: true, accept: ['office'] },
  { id: 'pdf-to-excel', category: 'convert', icon: 'Sheet', en: ['PDF to Excel', 'Extract tables to XLSX (server, best effort).'], hi: ['PDF से Excel', 'तालिकाएँ XLSX में।'], status: 'server', accept: PDF },
  { id: 'excel-to-pdf', category: 'convert', icon: 'Table', en: ['Excel to PDF', 'XLS/XLSX to PDF via LibreOffice.'], hi: ['Excel से PDF', 'XLS/XLSX को PDF बनाएँ।'], status: 'server', accept: ['office'] },
  { id: 'pdf-to-powerpoint', category: 'convert', icon: 'Presentation', en: ['PDF to PowerPoint', 'Each page becomes a slide (server).'], hi: ['PDF से PowerPoint', 'हर पेज एक स्लाइड।'], status: 'server', accept: PDF },
  { id: 'powerpoint-to-pdf', category: 'convert', icon: 'MonitorPlay', en: ['PowerPoint to PDF', 'PPT/PPTX to PDF via LibreOffice.'], hi: ['PowerPoint से PDF', 'PPT/PPTX को PDF बनाएँ।'], status: 'server', accept: ['office'] },
  { id: 'html-to-pdf', category: 'convert', icon: 'Code', en: ['HTML to PDF', 'Convert an HTML file to PDF (server).'], hi: ['HTML से PDF', 'HTML फ़ाइल को PDF बनाएँ।'], status: 'server', accept: ['text/html'] },
  { id: 'pdf-to-pdfa', category: 'convert', icon: 'Archive', en: ['PDF to PDF/A', 'Archival PDF/A-2b via Ghostscript (server).'], hi: ['PDF से PDF/A', 'संग्रह हेतु PDF/A।'], status: 'server', accept: PDF },
  // EDIT
  { id: 'edit-pdf', category: 'edit', icon: 'PenLine', en: ['Edit PDF', 'Add text, images, signature, highlight, draw, shapes and comments.'], hi: ['PDF एडिट करें', 'टेक्स्ट, फोटो, सिग्नेचर, ड्रॉ, आकृतियाँ जोड़ें।'], status: 'browser', popular: true, accept: PDF },
  { id: 'sign-pdf', category: 'edit', icon: 'Signature', en: ['Add Signature', 'Draw or upload a signature and place it.'], hi: ['सिग्नेचर जोड़ें', 'सिग्नेचर बनाकर लगाएँ।'], status: 'browser', accept: PDF },
  { id: 'watermark-pdf', category: 'edit', icon: 'Stamp', en: ['Add Watermark', 'Diagonal text watermark on every page.'], hi: ['वॉटरमार्क जोड़ें', 'हर पेज पर वॉटरमार्क।'], status: 'browser', accept: PDF },
  // SECURITY
  { id: 'protect-pdf', category: 'security', icon: 'Lock', en: ['Protect PDF', 'Add AES-256 password protection (server, qpdf).'], hi: ['PDF लॉक करें', 'पासवर्ड से सुरक्षित करें।'], status: 'server', accept: PDF },
  { id: 'unlock-pdf', category: 'security', icon: 'Unlock', en: ['Unlock PDF', 'Remove a password you know (server, qpdf).'], hi: ['PDF अनलॉक', 'ज्ञात पासवर्ड हटाएँ।'], status: 'server', accept: PDF },
  { id: 'remove-metadata', category: 'security', icon: 'EyeOff', en: ['Remove Metadata', 'Strip author, title, dates and XMP metadata.'], hi: ['मेटाडेटा हटाएँ', 'लेखक, तारीख आदि हटाएँ।'], status: 'browser', accept: PDF },
  { id: 'redact-pdf', category: 'security', icon: 'SquareX', en: ['Secure Redaction', 'Black out areas permanently (page is flattened).'], hi: ['सुरक्षित रिडैक्शन', 'जानकारी स्थायी रूप से छिपाएँ।'], status: 'browser', accept: PDF },
  { id: 'verify-signature', category: 'security', icon: 'BadgeCheck', en: ['Verify Digital Signatures', 'Check signature validity (server, pyHanko).'], hi: ['डिजिटल सिग्नेचर जाँचें', 'सिग्नेचर की वैधता जाँचें।'], status: 'server', accept: PDF },
  // OCR
  { id: 'ocr-pdf', category: 'ocr', icon: 'ScanText', en: ['OCR PDF', 'Read text from scanned PDFs (English, Hindi, Urdu).'], hi: ['OCR PDF', 'स्कैन PDF से टेक्स्ट पढ़ें।'], status: 'browser', popular: true, accept: PDF },
  { id: 'image-to-text', category: 'ocr', icon: 'TextSelect', en: ['Image to Text', 'Extract text from photos and scans.'], hi: ['फोटो से टेक्स्ट', 'फोटो से टेक्स्ट निकालें।'], status: 'browser', accept: IMG },
  { id: 'searchable-pdf', category: 'ocr', icon: 'FileSearch', en: ['Searchable PDF', 'Add an invisible text layer to scans.'], hi: ['सर्चेबल PDF', 'स्कैन PDF को खोजने योग्य बनाएँ।'], status: 'browser', accept: PDF },
  // UTILITIES
  { id: 'compare-pdf', category: 'utility', icon: 'GitCompare', en: ['Compare PDF', 'Show text differences between two PDFs.'], hi: ['PDF तुलना', 'दो PDF के अंतर देखें।'], status: 'browser', accept: PDF, multiple: true },
  { id: 'pdf-metadata', category: 'utility', icon: 'Tags', en: ['Metadata Viewer', 'View and edit title, author, keywords.'], hi: ['मेटाडेटा देखें', 'शीर्षक, लेखक देखें/बदलें।'], status: 'browser', accept: PDF },
  { id: 'page-size', category: 'utility', icon: 'Ruler', en: ['Page Size Converter', 'Fit pages to A4, Letter, Legal, A3 or A5.'], hi: ['पेज साइज़ बदलें', 'A4, Legal आदि में बदलें।'], status: 'browser', accept: PDF },
  { id: 'repair-pdf', category: 'utility', icon: 'Wrench', en: ['Repair PDF', 'Rebuild a damaged PDF’s structure.'], hi: ['PDF रिपेयर', 'खराब PDF ठीक करें।'], status: 'browser', accept: PDF },
  { id: 'pdf-info', category: 'utility', icon: 'Info', en: ['PDF Information', 'Pages, sizes, rotation, file size.'], hi: ['PDF जानकारी', 'पेज, साइज़ आदि देखें।'], status: 'browser', accept: PDF },
  { id: 'print-prep', category: 'utility', icon: 'Printer', en: ['Print Preparation', 'Normalise size, add margins, 2-up layout.'], hi: ['प्रिंट तैयारी', 'प्रिंट के लिए तैयार करें।'], status: 'browser', accept: PDF },
  // CSC
  { id: 'passport-photo', category: 'csc', icon: 'UserSquare', en: ['Passport Photo Maker', 'Crop, presets, sheet on 4×6 or A4, JPG/PDF.'], hi: ['पासपोर्ट फोटो मेकर', 'फोटो काटें, 4×6/A4 शीट बनाएँ।'], status: 'browser', popular: true, accept: IMG },
  { id: 'signature-resizer', category: 'csc', icon: 'PenTool', en: ['Signature Resizer', 'Exact size and KB for forms, white background.'], hi: ['सिग्नेचर रीसाइज़र', 'फॉर्म हेतु साइज़ व KB सेट करें।'], status: 'browser', popular: true, accept: IMG },
  { id: 'scan-to-pdf', category: 'csc', icon: 'ScanLine', en: ['Scan Documents to PDF', 'Camera/photos to PDF, front & back ordering, A4/Legal.'], hi: ['स्कैन से PDF', 'फोटो से PDF, आगे-पीछे क्रम।'], status: 'browser', accept: [...IMG, ...PDF], multiple: true },
  { id: 'id-card-pdf', category: 'csc', icon: 'IdCard', en: ['ID Card on A4 (Aadhaar / PAN)', 'Front & back of an ID card on one A4 page.'], hi: ['ID कार्ड A4 (आधार/PAN)', 'कार्ड के दोनों तरफ एक A4 पर।'], status: 'browser', accept: IMG },
  { id: 'certificate-pdf', category: 'csc', icon: 'Award', en: ['Certificate / Form PDF', 'Combine docs, place photo & signature, reduce size.'], hi: ['प्रमाणपत्र / फॉर्म PDF', 'दस्तावेज़ जोड़ें, फोटो-सिग्नेचर लगाएँ।'], status: 'browser', accept: [...IMG, ...PDF], multiple: true },
  { id: 'document-resize', category: 'csc', icon: 'FileDown', en: ['Document Size Reducer', 'Shrink a PDF below a portal’s KB limit.'], hi: ['डॉक्यूमेंट साइज़ कम करें', 'पोर्टल की KB सीमा में लाएँ।'], status: 'browser', accept: PDF },
  // IMAGE
  { id: 'image-compressor', category: 'image', icon: 'ImageDown', en: ['Image Compressor', 'Reduce image size by quality or target KB.'], hi: ['इमेज कंप्रेसर', 'फोटो का साइज़ कम करें।'], status: 'browser', popular: true, accept: IMG, multiple: true },
  { id: 'image-resizer', category: 'image', icon: 'Scaling', en: ['Image Resizer', 'Resize by pixels, cm or percentage.'], hi: ['इमेज रीसाइज़र', 'पिक्सेल/सेमी में साइज़ बदलें।'], status: 'browser', accept: IMG, multiple: true },
  { id: 'image-cropper', category: 'image', icon: 'Crop', en: ['Image Cropper', 'Crop freely or to a fixed ratio.'], hi: ['इमेज क्रॉपर', 'फोटो काटें।'], status: 'browser', accept: IMG },
  { id: 'jpg-to-png', category: 'image', icon: 'RefreshCw', en: ['JPG to PNG', 'Convert JPG/WebP to PNG.'], hi: ['JPG से PNG', 'JPG को PNG बनाएँ।'], status: 'browser', accept: ['image/jpeg', 'image/webp'], multiple: true },
  { id: 'png-to-jpg', category: 'image', icon: 'RefreshCcw', en: ['PNG to JPG', 'Convert PNG/WebP to JPG with white background.'], hi: ['PNG से JPG', 'PNG को JPG बनाएँ।'], status: 'browser', accept: ['image/png', 'image/webp'], multiple: true },
  { id: 'images-to-pdf', category: 'image', icon: 'Images', en: ['Multiple Images to PDF', 'Many images into one PDF, any order.'], hi: ['कई फोटो से PDF', 'कई फोटो को एक PDF में।'], status: 'browser', accept: IMG, multiple: true },
  // AI
  { id: 'chat-with-pdf', category: 'ai', icon: 'MessagesSquare', en: ['Chat with PDF', 'Ask questions about your document.'], hi: ['PDF से चैट', 'दस्तावेज़ से सवाल पूछें।'], status: 'ai', accept: PDF },
  { id: 'summarize-pdf', category: 'ai', icon: 'ListCollapse', en: ['Summarize PDF', 'Short summary of a long document.'], hi: ['PDF सारांश', 'लंबे दस्तावेज़ का सारांश।'], status: 'ai', accept: PDF },
  { id: 'translate-pdf', category: 'ai', icon: 'Languages', en: ['Translate Document', 'Translate PDF text (Hindi ↔ English and more).'], hi: ['अनुवाद करें', 'दस्तावेज़ का अनुवाद।'], status: 'ai', accept: PDF },
  { id: 'extract-info', category: 'ai', icon: 'ListChecks', en: ['Extract Important Info', 'Names, dates, amounts, IDs as a list.'], hi: ['मुख्य जानकारी निकालें', 'नाम, तारीख, राशि आदि।'], status: 'ai', accept: PDF },
  { id: 'ai-compare', category: 'ai', icon: 'Scale', en: ['AI Compare Documents', 'Explain meaningful differences.'], hi: ['AI तुलना', 'अर्थपूर्ण अंतर समझाएँ।'], status: 'ai', accept: PDF, multiple: true }
];

export const CATEGORIES: { id: Category; en: string; hi: string; icon: string }[] = [
  { id: 'organize', en: 'Organize PDF', hi: 'PDF व्यवस्थित करें', icon: 'LayoutGrid' },
  { id: 'compress', en: 'Compress PDF', hi: 'PDF कंप्रेस', icon: 'Minimize2' },
  { id: 'convert', en: 'Convert PDF', hi: 'PDF कन्वर्ट', icon: 'ArrowLeftRight' },
  { id: 'edit', en: 'Edit PDF', hi: 'PDF एडिट', icon: 'PenLine' },
  { id: 'security', en: 'PDF Security', hi: 'PDF सुरक्षा', icon: 'ShieldCheck' },
  { id: 'ocr', en: 'OCR', hi: 'OCR', icon: 'ScanText' },
  { id: 'utility', en: 'Other Utilities', hi: 'अन्य टूल', icon: 'Wrench' },
  { id: 'csc', en: 'CSC Special Tools', hi: 'CSC विशेष टूल', icon: 'BadgeIndianRupee' },
  { id: 'image', en: 'Image Tools', hi: 'इमेज टूल', icon: 'Image' },
  { id: 'ai', en: 'AI Tools (optional)', hi: 'AI टूल (वैकल्पिक)', icon: 'Sparkles' }
];

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
