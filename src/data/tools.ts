import { MICRO } from '../micro/registry.ts';

/**
 * Tool registry: the single source of truth for navigation, the home page, category hubs,
 * "related tools", the sitemap and the roadmap.
 *
 * To add a tool: add an entry here, then create src/pages/<slug>.astro (see docs/ADDING-A-TOOL.md).
 */

export type CategoryId = 'pdf' | 'image' | 'video' | 'finance' | 'abroad' | 'exam' | 'student' | 'everyday' | 'math'
  | 'dev' | 'data' | 'text' | 'design' | 'security' | 'social' | 'files' | 'business';

export interface Category {
  id: CategoryId;
  /** Short label used on the binder tabs. */
  label: string;
  /** Hub page path. */
  path: string;
  title: string;
  description: string;
  icon: string;
  /** Highlighter colour for the category's binder tab and tool icons (dark ink text sits on it). */
  color: string;
}

/** Order = the order of the binder tabs: what students reach for first. */
export const CATEGORIES: Category[] = [
  { id: 'pdf', label: 'PDF', path: '/pdf-tools', icon: '📄', color: '#ffa3b5',
    title: 'Free PDF Tools: Compress, Merge, Split, Convert',
    description: 'Compress, merge, split, rotate and convert PDF files for free. Everything runs in your browser, so your documents are never uploaded.' },
  { id: 'image', label: 'Image', path: '/image-tools', icon: '🖼️', color: '#8fd8ff',
    title: 'Free Image Tools: Compress, Resize, Convert, Crop',
    description: 'Compress images to an exact KB size, resize, crop and convert JPG, PNG, WebP and HEIC. No upload, no watermark, no sign-up.' },
  { id: 'exam', label: 'Exam & Govt', path: '/exam-tools', icon: '🏛️', color: '#ffd36b',
    title: 'Exam Photo & Signature Resizer and Government Form Tools',
    description: 'Resize photos and signatures to the exact KB and pixel size for SSC, IBPS, UPSC, NEET, JEE and PAN card forms. Free, private and instant.' },
  { id: 'student', label: 'Student', path: '/student-tools', icon: '🎓', color: '#c8b6ff',
    title: 'Free Student Tools: Attendance, CGPA, Handwriting',
    description: 'Attendance calculator, CGPA to percentage converter, text to handwriting and more free tools for students.' },
  { id: 'math', label: 'Math', path: '/math-calculators', icon: '➗', color: '#9fe8d7',
    title: 'Free Math Calculators: Fractions, Percentage, Statistics',
    description: 'Fractions, percentage change, average, standard deviation, HCF and LCM, quadratic and linear equations, logs, powers, roots, geometry and Roman numerals, with working.' },
  { id: 'dev', label: 'Dev', path: '/developer-tools', icon: '💻', color: '#7de3c9',
    title: 'Free Developer Tools: JSON, Regex, Base64, JWT, Hash',
    description: 'Formatters, encoders, decoders and generators for developers: JSON, regex, Base64, URL, JWT, hashes, UUIDs, SQL, YAML and more. Nothing leaves your browser.' },
  { id: 'text', label: 'Text', path: '/text-tools', icon: '✍️', color: '#ffe45c',
    title: 'Free Text Tools: Case Converter, Fancy Fonts, Line Tools',
    description: 'Change case, make fancy Instagram fonts, sort and dedupe lines, find and replace, extract emails and links, and count words. Instant and private.' },
  { id: 'data', label: 'Data', path: '/data-tools', icon: '📊', color: '#d4f36e',
    title: 'Free Data Tools: CSV to JSON, CSV Viewer, Statistics',
    description: 'Convert CSV, JSON, TSV and SQL, view and clean spreadsheets, and work out statistics. Your data stays on your device.' },
  { id: 'design', label: 'Design', path: '/design-tools', icon: '🎨', color: '#f9b4e0',
    title: 'Free Design Tools: Colors, Gradients, CSS Generators',
    description: 'Color picker and converter, palettes, gradients, shadows, glassmorphism, contrast checker and CSS unit tools for designers and front-end developers.' },
  { id: 'video', label: 'Video & Audio', path: '/video-tools', icon: '🎬', color: '#ffbc6b',
    title: 'Free Video Tools: Compress, Trim, Convert, Record',
    description: 'Compress, trim and convert videos, extract MP3 audio, record your screen, plus YouTube creator tools: thumbnails, embed code, timestamps and earnings.' },
  { id: 'social', label: 'Social', path: '/social-media-tools', icon: '📣', color: '#ffab91',
    title: 'Free Social Media Tools: Post Sizes, Captions, Fonts',
    description: 'Resize images for Instagram, X, LinkedIn and WhatsApp, format captions, split threads, make memes and build share links.' },
  { id: 'finance', label: 'Finance', path: '/finance-calculators', icon: '💰', color: '#86eba6',
    title: 'Free Finance Calculators: EMI, SIP, Income Tax, GST',
    description: 'EMI, SIP, income tax (new vs old regime), GST, FD and PPF calculators with year-by-year tables and shareable results.' },
  { id: 'business', label: 'Business', path: '/business-tools', icon: '🧾', color: '#ffc9a3',
    title: 'Free Business Tools: Receipts, Margins, Break-even',
    description: 'Receipts, challans and purchase orders as PDF, plus profit margin, markup, break-even, ROI and ad metric calculators for small businesses.' },
  { id: 'security', label: 'Privacy', path: '/privacy-tools', icon: '🛡️', color: '#c2cde6',
    title: 'Free Privacy & Security Tools: Passwords, Hashes, Encryption',
    description: 'Generate passwords and keys, encrypt text and files, check hashes, and strip location data from photos. Everything happens on your device.' },
  { id: 'files', label: 'Files', path: '/file-tools', icon: '🗂️', color: '#e2c6ff',
    title: 'Free File Tools: ZIP, File Type, Hex Viewer, Rename',
    description: 'Create and open ZIP files, detect a file\'s real type, view hex, compare files and rename in bulk, without uploading anything.' },
  { id: 'abroad', label: 'Abroad', path: '/move-abroad-tools', icon: '✈️', color: '#a9d2ff',
    title: 'Moving Abroad Tools: Salary vs India, PPP, Currency',
    description: 'Compare a foreign job offer with India: take-home after tax, living costs, savings in rupees, PPP, and live currency rates for USD, GBP, EUR, AED and more.' },
  { id: 'everyday', label: 'Everyday', path: '/everyday-tools', icon: '🧰', color: '#f5d3a8',
    title: 'Free Everyday Tools: Calculators, Converters, Timers',
    description: 'Percentage, age, date and math calculators, unit converters, timers, random pickers, QR codes and more everyday tools.' },
];

export interface Tool {
  slug: string;
  /** Short name for cards and nav. */
  name: string;
  /** SEO <title> (the brand is appended automatically). Keep the main keyword first. */
  title: string;
  /** Meta description, max ~155 characters. */
  description: string;
  /** One-line card text. */
  short: string;
  category: CategoryId;
  icon: string;
  /** 'live' tools are built; 'planned' ones show only on the roadmap page. */
  status: 'live' | 'planned';
  /** Extra search phrases for the on-site search box. */
  keywords?: string;
  /** Show this tool in the home page "popular" row. */
  popular?: boolean;
  /** Pages that only make sense on a desktop (e.g. screen recording). */
  desktopOnly?: boolean;
  /** Which generic steps/promise fit (set for micro tools; others are inferred from the category). */
  kind?: 'file' | 'calc' | 'maker' | 'text';
  /** Rendered by src/pages/[micro].astro from src/micro/defs (English only). */
  micro?: boolean;
}

export const TOOLS: Tool[] = [
  // ---------- PDF ----------
  { slug: 'compress-pdf', name: 'Compress PDF', category: 'pdf', icon: '🗜️', status: 'live', popular: true,
    title: 'Compress PDF Online Free – Reduce PDF Size Without Uploading',
    description: 'Reduce PDF file size for free, in your browser. No upload, no sign-up and no daily limits. Choose a compression level and download instantly.',
    short: 'Make PDFs smaller while keeping text sharp.', keywords: 'reduce pdf size shrink pdf pdf compressor 1mb 500kb 200kb' },
  { slug: 'merge-pdf', name: 'Merge PDF', category: 'pdf', icon: '🔗', status: 'live', popular: true,
    title: 'Merge PDF Online Free – Combine PDF Files in Your Browser',
    description: 'Combine multiple PDF files into one, in any order. Free, unlimited and private: files never leave your device.',
    short: 'Combine several PDFs into one file.', keywords: 'combine pdf join pdf' },
  { slug: 'split-pdf', name: 'Split PDF', category: 'pdf', icon: '✂️', status: 'live',
    title: 'Split PDF Online Free – Extract Pages or Split Into Files',
    description: 'Split a PDF into separate files or extract a page range. Free, unlimited and private. Nothing is uploaded.',
    short: 'Extract pages or split a PDF into parts.', keywords: 'extract pages separate pdf cut pdf' },
  { slug: 'jpg-to-pdf', name: 'JPG to PDF', category: 'pdf', icon: '🖼️', status: 'live', popular: true,
    title: 'JPG to PDF Converter Free – Images to PDF, No Upload',
    description: 'Convert JPG, PNG, WebP and HEIC photos to a single PDF. Pick A4 or Letter, margins and order. Free, private, no watermark.',
    short: 'Turn photos and scans into one PDF.', keywords: 'image to pdf png to pdf photo to pdf heic to pdf' },
  { slug: 'pdf-to-jpg', name: 'PDF to JPG', category: 'pdf', icon: '🏞️', status: 'live',
    title: 'PDF to JPG Converter Free – Convert PDF Pages to Images',
    description: 'Convert every PDF page to a high-quality JPG or PNG image. Choose resolution, download as ZIP. Free and private.',
    short: 'Save PDF pages as JPG or PNG images.', keywords: 'pdf to image pdf to png' },
  { slug: 'rotate-pdf', name: 'Rotate PDF', category: 'pdf', icon: '🔄', status: 'live',
    title: 'Rotate PDF Online Free – Rotate One Page or All Pages',
    description: 'Rotate PDF pages left or right and save permanently. Rotate single pages or the whole document. Free, private, no upload.',
    short: 'Fix sideways or upside-down pages.', keywords: 'turn pdf pages' },
  { slug: 'organize-pdf', name: 'Organize PDF', category: 'pdf', icon: '🗂️', status: 'live',
    title: 'Organize PDF – Reorder, Delete and Rotate PDF Pages Free',
    description: 'Drag to reorder PDF pages, delete pages you do not need and rotate the rest. Free, unlimited and fully in your browser.',
    short: 'Reorder, delete and rotate pages.', keywords: 'delete pdf pages remove pages reorder pdf rearrange' },
  { slug: 'add-page-numbers-to-pdf', name: 'Add Page Numbers', category: 'pdf', icon: '🔢', status: 'live',
    title: 'Add Page Numbers to PDF Online Free',
    description: 'Insert page numbers into a PDF: choose position, format ("Page 1 of 10"), size and starting number. Free and private.',
    short: 'Number the pages of any PDF.', keywords: 'pdf page numbering' },
  { slug: 'watermark-pdf', name: 'Watermark PDF', category: 'pdf', icon: '💧', status: 'live',
    title: 'Add Watermark to PDF Online Free – Text Watermark',
    description: 'Stamp a text watermark such as CONFIDENTIAL or your name on every PDF page. Control opacity, angle and size. Free, private.',
    short: 'Stamp text across every page.', keywords: 'pdf stamp confidential' },
  { slug: 'unlock-pdf', name: 'Unlock PDF', category: 'pdf', icon: '🔓', status: 'live', popular: true,
    title: 'Unlock PDF – Remove Password from PDF (Aadhaar, Bank Statement)',
    description: 'Remove the password from a PDF you can open, including e-Aadhaar, bank statements and ITR-V, plus print and copy restrictions. No upload, no quality loss.',
    short: 'Remove a PDF password or print lock.', keywords: 'remove pdf password pdf password remover decrypt pdf aadhaar pdf password bank statement password unlock' },
  { slug: 'protect-pdf', name: 'Protect PDF', category: 'pdf', icon: '🔒', status: 'live',
    title: 'Protect PDF with Password – AES-256, Free, No Upload',
    description: 'Add a password to a PDF with AES-256 encryption and block printing or copying if you like. Encrypted on your device, never uploaded.',
    short: 'Add a password to a PDF.', keywords: 'password protect pdf encrypt pdf lock pdf secure pdf add password' },
  { slug: 'edit-pdf', name: 'Edit PDF', category: 'pdf', icon: '📝', status: 'live', popular: true,
    title: 'Edit PDF Online Free – Add Text, White-out, Highlight',
    description: 'Add text, white-out, highlights, boxes and images to a PDF in your browser. True redaction option. Free, no sign-up, no upload.',
    short: 'Add text, white-out, highlight, images.', keywords: 'pdf editor add text to pdf write on pdf redact pdf whiteout fill pdf' },
  { slug: 'sign-pdf', name: 'Sign PDF', category: 'pdf', icon: '✍️', status: 'live', popular: true,
    title: 'Sign PDF Online Free – Add Your Signature, No Sign-Up',
    description: 'Draw, type or upload your signature and place it on any PDF page. Free e-signature with no account and no upload.',
    short: 'Draw or type a signature and place it.', keywords: 'esign e-signature fill and sign signature on pdf' },

  // ---------- Image ----------
  { slug: 'resize-image-to-kb', name: 'Resize Image to KB', category: 'image', icon: '🎯', status: 'live', popular: true,
    title: 'Resize Image to KB – Compress Photo to Exact KB Size Online',
    description: 'Compress a photo or signature to an exact size in KB (e.g. 20 KB, 50 KB, 100 KB) with optional pixel size and DPI. Free, no upload.',
    short: 'Hit an exact KB size, minimum and maximum.', keywords: 'compress image to kb reduce photo size kb jpeg 20kb 50kb 100kb' },
  { slug: 'image-compressor', name: 'Image Compressor', category: 'image', icon: '📉', status: 'live', popular: true,
    title: 'Image Compressor – Compress JPG, PNG, WebP Online Free',
    description: 'Compress JPG, PNG and WebP images in bulk without visible quality loss. No upload, no limit on file count. Download as ZIP.',
    short: 'Shrink JPG, PNG and WebP in bulk.', keywords: 'compress image reduce image size tinypng compress png compress jpeg' },
  { slug: 'resize-image', name: 'Image Resizer', category: 'image', icon: '📐', status: 'live',
    title: 'Resize Image Online Free – Change Image Size in Pixels',
    description: 'Resize images by pixels or percentage, or use presets for Instagram, WhatsApp, YouTube and passport sizes. Bulk, free, private.',
    short: 'Change width and height in pixels or %.', keywords: 'image resizer photo resizer change dimensions' },
  { slug: 'crop-image', name: 'Crop Image', category: 'image', icon: '✂️', status: 'live',
    title: 'Crop Image Online Free – Square, Circle and Custom Crop',
    description: 'Crop photos to any size or aspect ratio (1:1, 4:5, 16:9) or make a circle profile picture. Free, private and instant.',
    short: 'Crop to any ratio, or a circle.', keywords: 'circle crop profile picture square crop' },
  { slug: 'heic-to-jpg', name: 'HEIC to JPG', category: 'image', icon: '🍏', status: 'live',
    title: 'HEIC to JPG Converter – Convert iPhone Photos Free',
    description: 'Convert iPhone HEIC/HEIF photos to JPG or PNG in bulk, right in your browser. No upload, no app needed, no watermark.',
    short: 'Convert iPhone photos to JPG.', keywords: 'heif to jpg iphone photo convert' },
  { slug: 'png-to-jpg', name: 'PNG to JPG', category: 'image', icon: '🔁', status: 'live',
    title: 'PNG to JPG Converter Online Free – Bulk, No Upload',
    description: 'Convert PNG images to JPG in bulk. Choose quality and background colour for transparent areas. Free and private.',
    short: 'Convert PNG to smaller JPG files.' },
  { slug: 'jpg-to-png', name: 'JPG to PNG', category: 'image', icon: '🔁', status: 'live',
    title: 'JPG to PNG Converter Online Free – Bulk, No Upload',
    description: 'Convert JPG or JPEG photos to PNG format in bulk. Lossless output, free, private and instant.',
    short: 'Convert JPG to lossless PNG.' },
  { slug: 'webp-to-jpg', name: 'WebP to JPG', category: 'image', icon: '🔁', status: 'live',
    title: 'WebP to JPG Converter Online Free – Bulk, No Upload',
    description: 'Convert WebP images to JPG or PNG so they open everywhere. Bulk conversion, free and fully private.',
    short: 'Make WebP images open everywhere.', keywords: 'webp to png' },
  { slug: 'image-converter', name: 'Image Converter', category: 'image', icon: '🔄', status: 'live',
    title: 'Image Converter – Convert to JPG, PNG, WebP Online Free',
    description: 'Convert images between JPG, PNG, WebP and HEIC. Bulk conversion with quality control, free and private.',
    short: 'Convert between JPG, PNG, WebP, HEIC.', keywords: 'convert image format' },

  // ---------- Exam & Govt ----------
  { slug: 'exam-photo-resizer', name: 'Exam Photo Resizer', category: 'exam', icon: '🪪', status: 'live', popular: true,
    title: 'Exam Photo & Signature Resizer – SSC, IBPS, UPSC, NEET',
    description: 'Resize photo and signature to the exact KB and pixel size for SSC, IBPS, UPSC, NEET, JEE and PAN forms. Free, private, instant.',
    short: 'Presets for SSC, IBPS, UPSC, NEET, PAN.', keywords: 'photo signature resize sarkari form government exam passport photo' },
  { slug: 'signature-resizer', name: 'Signature Resizer', category: 'exam', icon: '🖊️', status: 'live',
    title: 'Signature Resizer – Resize Signature to 10-20 KB Online',
    description: 'Resize and clean a scanned signature to 10-20 KB (or any size) with a white background for exam and government forms. Free, private.',
    short: 'Clean and resize a signature to KB.', keywords: 'signature compress signature 20kb signature size' },

  // ---------- Video ----------
  { slug: 'compress-video', name: 'Compress Video', category: 'video', icon: '🗜️', status: 'live', popular: true,
    title: 'Compress Video Online Free – Reduce MP4 Size, No Watermark',
    description: 'Reduce video size for WhatsApp, email or Discord, with no watermark and no upload. Pick quality, resolution or a target size in MB.',
    short: 'Shrink videos to a target MB, no watermark.', keywords: 'reduce video size video compressor mp4 compress whatsapp discord 25mb' },
  { slug: 'trim-video', name: 'Trim Video', category: 'video', icon: '✂️', status: 'live',
    title: 'Trim Video Online Free – Cut MP4 Without Watermark',
    description: 'Cut the start and end off a video in your browser. Fast, free, no watermark and no upload. Works with MP4, MOV and WebM.',
    short: 'Cut the start or end of a clip.', keywords: 'cut video video cutter clip video' },
  { slug: 'video-to-mp3', name: 'Video to MP3', category: 'video', icon: '🎵', status: 'live', popular: true,
    title: 'Video to MP3 Converter – Extract Audio From MP4 Free',
    description: 'Extract the audio from MP4, MOV or WebM videos and save it as MP3. Free, fast and private. Files never leave your device.',
    short: 'Extract MP3 audio from a video.', keywords: 'mp4 to mp3 extract audio convert video to audio' },
  { slug: 'mov-to-mp4', name: 'MOV to MP4', category: 'video', icon: '🎞️', status: 'live',
    title: 'MOV to MP4 Converter Online Free – Also MKV, WebM',
    description: 'Convert MOV, MKV and WebM videos to MP4 that plays everywhere. Free, no watermark and no upload.',
    short: 'Convert MOV, MKV, WebM to MP4.', keywords: 'convert video to mp4 mkv to mp4 webm to mp4 video converter' },
  { slug: 'remove-audio-from-video', name: 'Mute Video', category: 'video', icon: '🔇', status: 'live',
    title: 'Remove Audio From Video Online Free – Mute Video',
    description: 'Remove the sound from a video in seconds, without re-encoding. Free, private and no watermark.',
    short: 'Remove the sound track from a video.', keywords: 'mute video remove sound' },
  { slug: 'screen-recorder', name: 'Screen Recorder', category: 'video', icon: '⏺️', status: 'live', desktopOnly: true,
    title: 'Free Online Screen Recorder – No Watermark, No Time Limit',
    description: 'Record your screen, a window or a tab with microphone audio, straight from the browser. No install, no watermark, no time limit.',
    short: 'Record screen + mic, no watermark.', keywords: 'record screen capture screen video' },

  // ---------- Finance ----------
  { slug: 'emi-calculator', name: 'EMI Calculator', category: 'finance', icon: '🏦', status: 'live', popular: true,
    title: 'EMI Calculator – Home, Car & Personal Loan EMI With Table',
    description: 'Calculate your loan EMI, total interest and a month-by-month amortization schedule for home, car or personal loans. Free and instant.',
    short: 'Loan EMI with amortization schedule.', keywords: 'loan calculator home loan car loan personal loan' },
  { slug: 'loan-eligibility-calculator', name: 'Loan Eligibility', category: 'finance', icon: '✅', status: 'live',
    title: 'Loan Eligibility Calculator – How Much Loan Can I Get?',
    description: 'Find the maximum home, car or personal loan you can get from your salary and existing EMIs (FOIR method), with an age-based tenure check.',
    short: 'Max loan from your salary.', keywords: 'home loan eligibility how much loan salary foir' },
  { slug: 'balance-transfer-calculator', name: 'Balance Transfer', category: 'finance', icon: '🔀', status: 'live',
    title: 'Home Loan Balance Transfer Calculator – Savings After Fees',
    description: 'Should you switch your loan to a lower rate? See new EMI, interest saved after processing fees and the break-even month. Free.',
    short: 'Is switching banks worth it?', keywords: 'refinance home loan transfer lower interest' },
  { slug: 'loan-comparison-calculator', name: 'Compare Loan Offers', category: 'finance', icon: '⚖️', status: 'live',
    title: 'Loan Comparison Calculator – True Cost & APR With Fees',
    description: 'Compare up to 3 loan offers side by side: EMI, total interest, processing fees with GST and the true APR. Find the cheapest loan.',
    short: 'Find the truly cheapest loan (APR).', keywords: 'compare loans apr processing fee personal loan offers' },
  { slug: 'sip-calculator', name: 'SIP Calculator', category: 'finance', icon: '📈', status: 'live', popular: true,
    title: 'SIP Calculator – Mutual Fund Returns With Step-Up SIP',
    description: 'Estimate mutual fund SIP returns with optional annual step-up and lump sum. See invested amount, gains and a year-wise table.',
    short: 'SIP + step-up + lump sum returns.', keywords: 'mutual fund calculator step up sip lumpsum' },
  { slug: 'income-tax-calculator', name: 'Income Tax Calculator', category: 'finance', icon: '🧾', status: 'live', popular: true,
    title: 'Income Tax Calculator FY 2026-27 – New vs Old Regime',
    description: 'Compare tax under the new and old regime for FY 2026-27 (AY 2027-28), with standard deduction, 87A rebate, surcharge and cess.',
    short: 'New vs old regime, FY 2026-27.', keywords: 'tax calculator new regime old regime salary tax india' },
  { slug: 'gst-calculator', name: 'GST Calculator', category: 'finance', icon: '🧮', status: 'live',
    title: 'GST Calculator India – Add or Remove GST (5%, 18%, 40%)',
    description: 'Add GST to a price or remove GST from an inclusive amount, with CGST/SGST/IGST split. Supports the 5%, 18% and 40% slabs.',
    short: 'Add or remove GST with CGST/SGST.', keywords: 'gst inclusive exclusive cgst sgst igst' },
  { slug: 'hra-calculator', name: 'HRA Calculator', category: 'finance', icon: '🏠', status: 'live',
    title: 'HRA Exemption Calculator – Tax-free HRA u/s 10(13A)',
    description: 'Calculate how much of your House Rent Allowance is exempt from tax and how much is taxable, for metro and non-metro cities.',
    short: 'Exempt and taxable HRA.', keywords: 'house rent allowance hra exemption' },
  { slug: 'lumpsum-calculator', name: 'Lumpsum Calculator', category: 'finance', icon: '💹', status: 'live',
    title: 'Lumpsum Calculator – One-time Investment Returns',
    description: 'Calculate the future value of a one-time mutual fund or stock investment with year-by-year growth. Free and instant.',
    short: 'Future value of a one-time investment.', keywords: 'lump sum mutual fund one time investment' },
  { slug: 'swp-calculator', name: 'SWP Calculator', category: 'finance', icon: '🧓', status: 'live',
    title: 'SWP Calculator – Monthly Withdrawal & How Long Money Lasts',
    description: 'Plan a systematic withdrawal plan: monthly income from a mutual fund corpus, balance left and when the money runs out.',
    short: 'Monthly income from a corpus.', keywords: 'systematic withdrawal plan retirement income' },
  { slug: 'rd-calculator', name: 'RD Calculator', category: 'finance', icon: '🐖', status: 'live',
    title: 'RD Calculator – Recurring Deposit Maturity (Bank Formula)',
    description: 'Calculate recurring deposit maturity and interest with quarterly compounding, as used by Indian banks and post offices.',
    short: 'Recurring deposit maturity.', keywords: 'recurring deposit post office rd sbi rd' },
  { slug: 'cagr-calculator', name: 'CAGR Calculator', category: 'finance', icon: '📊', status: 'live',
    title: 'CAGR Calculator – Compound Annual Growth Rate',
    description: 'Calculate the CAGR of an investment or business between two values, or project a future value at a given growth rate.',
    short: 'Annual growth rate between two values.', keywords: 'compound annual growth rate returns' },
  { slug: 'gratuity-calculator', name: 'Gratuity Calculator', category: 'finance', icon: '🎁', status: 'live',
    title: 'Gratuity Calculator 2026 – 15/26 Formula, New Labour Code',
    description: 'Calculate gratuity with the 15/26 formula, 6-month rounding, fixed-term eligibility under the 2025 labour codes and the ₹20 lakh tax-free limit.',
    short: 'Gratuity amount and tax-free limit.', keywords: 'gratuity formula labour code fixed term' },
  { slug: 'nps-calculator', name: 'NPS Calculator', category: 'finance', icon: '🧓', status: 'live',
    title: 'NPS Calculator 2026 – Corpus, Lump Sum & Pension (New 80% Rule)',
    description: 'Calculate your NPS corpus, tax-free lump sum and monthly pension with the new PFRDA exit rules: up to 80% lump sum for private-sector subscribers.',
    short: 'Corpus, lump sum and pension (new rules).', keywords: 'national pension system nps pension calculator nps withdrawal 80% annuity tier 1' },
  { slug: 'retirement-planner', name: 'Retirement Planner', category: 'finance', icon: '🏖️', status: 'live', popular: true,
    title: 'Retirement Planner – How Much Do I Need to Retire? (FIRE Calculator)',
    description: 'Work out the corpus you need to retire, the monthly SIP to get there and how long your current savings will last, adjusted for inflation.',
    short: 'Corpus needed, SIP to get there.', keywords: 'retirement calculator fire calculator retirement corpus how much to retire pension planning early retirement' },
  { slug: 'epf-calculator', name: 'EPF Calculator', category: 'finance', icon: '🏢', status: 'live',
    title: 'EPF Calculator – PF Corpus at Retirement (8.25%)',
    description: 'Estimate your EPF (provident fund) corpus at retirement with employer share, EPS split, VPF, salary hikes and the latest EPF interest rate.',
    short: 'Provident fund corpus at 58.', keywords: 'pf calculator provident fund epfo vpf' },
  { slug: 'sukanya-samriddhi-calculator', name: 'Sukanya Samriddhi Calculator', category: 'finance', icon: '👧', status: 'live',
    title: 'Sukanya Samriddhi Yojana Calculator – SSY Maturity (8.2%)',
    description: "Calculate your daughter's Sukanya Samriddhi (SSY) maturity amount: 15 years of deposits, maturity at 21 years, tax-free. Year-wise table.",
    short: 'SSY maturity for your daughter.', keywords: 'ssy calculator girl child scheme' },
  { slug: 'fd-calculator', name: 'FD Calculator', category: 'finance', icon: '🏧', status: 'live',
    title: 'FD Calculator – Fixed Deposit Maturity & Interest',
    description: 'Calculate fixed deposit maturity amount and interest with quarterly, monthly or yearly compounding. Free and instant.',
    short: 'Fixed deposit maturity and interest.', keywords: 'fixed deposit calculator' },
  { slug: 'compound-interest-calculator', name: 'Compound Interest Calculator', category: 'finance', icon: '📈', status: 'live',
    title: 'Compound Interest Calculator – Yearly, Quarterly, Monthly',
    description: 'Calculate compound interest with yearly, half-yearly, quarterly, monthly or daily compounding, optional monthly additions and a year-by-year table.',
    short: 'Maturity with any compounding.', keywords: 'ci calculator compound interest formula quarterly compounding monthly compounding' },
  { slug: 'simple-interest-calculator', name: 'Simple Interest Calculator', category: 'finance', icon: '➗', status: 'live',
    title: 'Simple Interest Calculator – SI = P × R × T ÷ 100 (With Working)',
    description: 'Calculate simple interest and the total amount for any time in years, months or days, with the formula and working shown.',
    short: 'SI and total amount, with working.', keywords: 'si calculator simple interest formula interest per month' },
  { slug: 'inflation-calculator', name: 'Inflation Calculator', category: 'finance', icon: '📉', status: 'live',
    title: 'Inflation Calculator India – Future Value of Money',
    description: 'See what things will cost in the future and how much buying power your money loses to inflation, year by year.',
    short: 'Future cost and value of money.', keywords: 'future value of money purchasing power cost of living inflation india' },
  { slug: 'ppf-calculator', name: 'PPF Calculator', category: 'finance', icon: '🛡️', status: 'live',
    title: 'PPF Calculator – Public Provident Fund Maturity',
    description: 'Calculate PPF maturity value, interest earned and a year-wise balance for 15 years or with extensions.',
    short: 'PPF maturity with yearly table.', keywords: 'public provident fund' },

  // ---------- Abroad ----------
  { slug: 'ppp-salary-calculator', name: 'Salary Abroad vs India', category: 'abroad', icon: '🌍', status: 'live', popular: true,
    title: 'Salary Abroad vs India Calculator – PPP, Tax & Savings in ₹',
    description: 'Compare a job offer in the US, UK, Canada, Germany, UAE and more with India: tax, living costs for your family, savings in rupees at live rates, PPP.',
    short: 'Foreign offer → savings in ₹, PPP, Indian CTC.', keywords: 'ppp calculator salary comparison usa vs india uk dubai abroad offer cost of living h1b' },
  { slug: 'salary-needed-abroad', name: 'Salary to Ask for Abroad', category: 'abroad', icon: '🤝', status: 'live', popular: true,
    title: 'What Salary to Ask for Abroad – From Your Indian CTC',
    description: 'Find the salary you need in the US, UK, Canada, Germany, Dubai or Singapore to save as much as you do in India. Free negotiation helper.',
    short: 'Indian CTC → salary to ask for abroad.', keywords: 'salary negotiation abroad relocation offer how much salary us uk dubai' },
  { slug: 'currency-converter', name: 'Currency Converter', category: 'abroad', icon: '💱', status: 'live',
    title: 'Currency Converter – Live USD, EUR, GBP, AED to INR Rates',
    description: 'Convert between the rupee and 35 currencies at live mid-market rates (ECB). USD, EUR, GBP, AED, SAR, CAD, AUD, SGD and more. Free, works offline.',
    short: 'Live rates for 35 currencies ↔ INR.', keywords: 'usd to inr dollar to rupee exchange rate forex aed to inr' },

  // ---------- Student ----------
  { slug: 'time-zone-converter', name: 'Time Zone Converter', category: 'abroad', icon: '🕒', status: 'live',
    title: 'Time Zone Converter – IST to EST, PST, GMT & Meeting Planner',
    description: 'Convert IST to US, UK, Europe, Gulf and Australia time with daylight saving handled, and find meeting hours that suit every city.',
    short: 'IST ↔ world time, meeting planner.', keywords: 'ist to est ist to pst ist to gmt time difference india usa meeting planner world clock' },
  { slug: 'attendance-calculator', name: 'Attendance Calculator', category: 'student', icon: '📅', status: 'live', popular: true,
    title: 'Attendance Calculator – How Many Classes to Reach 75%',
    description: 'Find out how many classes you must attend to reach 75% (or any target), or how many you can safely skip. Free and instant.',
    short: 'Classes needed for 75%, or safe to bunk.', keywords: 'bunk calculator 75 percent attendance' },
  { slug: 'cgpa-to-percentage', name: 'CGPA to Percentage', category: 'student', icon: '🎓', status: 'live',
    title: 'CGPA to Percentage Converter – CBSE, VTU, Mumbai, AKTU',
    description: 'Convert CGPA or SGPA to percentage using CBSE (×9.5), university formulas or your own. Includes percentage to CGPA.',
    short: 'Convert CGPA/SGPA to percentage.', keywords: 'sgpa to percentage cgpa calculator' },
  { slug: 'text-to-handwriting', name: 'Text to Handwriting', category: 'student', icon: '📝', status: 'live',
    title: 'Text to Handwriting Converter – Realistic Notes on Paper',
    description: 'Turn typed text into realistic handwriting on lined paper. Choose fonts, ink colour and paper, then download as images or PDF.',
    short: 'Typed text to handwritten pages.', keywords: 'handwriting generator assignment' },

  // ---------- Everyday ----------
  { slug: 'qr-code-generator', name: 'QR Code Generator', category: 'everyday', icon: '🔳', status: 'live', popular: true,
    title: 'QR Code Generator Free – Never Expires, No Sign-Up',
    description: 'Create QR codes for links, Wi-Fi, text, email, phone and contacts. Static codes that never expire, with colours and logo. PNG and SVG.',
    short: 'Static QR codes that never expire.', keywords: 'qr code maker wifi qr vcard qr' },
  { slug: 'upi-qr-code-generator', name: 'UPI QR Code', category: 'everyday', icon: '📲', status: 'live',
    title: 'UPI QR Code Generator – Free Payment QR for GPay, PhonePe',
    description: 'Create a UPI payment QR code with your UPI ID, name and optional amount. Works with GPay, PhonePe, Paytm and BHIM. Printable.',
    short: 'Payment QR for any UPI ID.', keywords: 'upi qr payment qr gpay phonepe paytm' },
  { slug: 'word-counter', name: 'Word Counter', category: 'everyday', icon: '🔤', status: 'live',
    title: 'Word Counter – Count Words, Characters and Reading Time',
    description: 'Count words, characters, sentences and paragraphs, with reading time and limits for X, Instagram, LinkedIn and SEO.',
    short: 'Words, characters, reading time.', keywords: 'character counter letter count' },
  { slug: 'age-calculator', name: 'Age Calculator', category: 'everyday', icon: '🎂', status: 'live',
    title: 'Age Calculator – Exact Age in Years, Months and Days',
    description: 'Calculate exact age from date of birth in years, months and days, or age as on a specific date (for exam eligibility).',
    short: 'Exact age, or age as on a date.', keywords: 'date of birth calculator age as on date' },
  { slug: 'discount-calculator', name: 'Discount Calculator', category: 'everyday', icon: '🏷️', status: 'live',
    title: 'Discount Calculator – Final Price After % Off, Extra Offers & GST',
    description: 'Find the final price after a discount, an extra coupon or bank offer, and GST, and the real combined discount.',
    short: 'Final price after % off.', keywords: 'percentage off sale price calculator discount percentage offer price' },
  { slug: 'percentage-calculator', name: 'Percentage Calculator', category: 'everyday', icon: '％', status: 'live',
    title: 'Percentage Calculator – Percent Of, Change and Increase',
    description: 'Work out X% of Y, what percent X is of Y, and percentage increase or decrease. Instant, with the formula shown.',
    short: 'Percent of, percent change and more.', keywords: 'percent calculator increase decrease' },
  { slug: 'number-to-words', name: 'Number to Words', category: 'everyday', icon: '🔠', status: 'live',
    title: 'Number to Words Converter – Lakh, Crore and Rupees',
    description: 'Convert numbers to words in the Indian (lakh, crore) or international (million) system, including rupees and paise for cheques.',
    short: 'Amount in words, lakh/crore or million.', keywords: 'amount in words rupees in words cheque' },
  { slug: 'unit-converter', name: 'Unit Converter', category: 'everyday', icon: '📏', status: 'live',
    title: 'Unit Converter – Length, Weight, Area, Gaj, Bigha, Acre',
    description: 'Convert length, weight, temperature, area, volume, speed and data, including Indian land units: gaj, bigha, marla, cent, guntha, kanal and acre.',
    short: 'Every unit, incl. gaj, bigha, marla.', keywords: 'feet to cm kg to lbs sq ft to sq m gaj to sq ft bigha acre hectare land converter' },
  { slug: 'bmi-calculator', name: 'BMI Calculator', category: 'everyday', icon: '⚖️', status: 'live',
    title: 'BMI Calculator – With Asian-Indian Cut-offs and Healthy Weight',
    description: 'Calculate your Body Mass Index in cm/kg or feet/pounds, with Asian-Indian and WHO categories and the healthy weight range for your height.',
    short: 'BMI with Indian cut-offs.', keywords: 'body mass index healthy weight obesity calculator' },
  { slug: 'days-calculator', name: 'Days Calculator', category: 'everyday', icon: '📅', status: 'live',
    title: 'Days Calculator – Days Between Dates, Working Days, Add Days',
    description: 'Count days, weeks, months and working days between two dates, or find the date N days before or after. For notice periods, due dates and countdowns.',
    short: 'Days between dates, add days.', keywords: 'date difference date calculator working days between dates notice period countdown' },
  { slug: 'password-generator', name: 'Password Generator', category: 'everyday', icon: '🔑', status: 'live',
    title: 'Strong Password Generator – Random, Secure, Offline',
    description: 'Generate strong random passwords and PINs on your device with a secure random generator, and check any password\'s strength. Nothing is sent or stored.',
    short: 'Strong passwords, made on device.', keywords: 'random password generator strong password checker pin generator' },
  { slug: 'json-formatter', name: 'JSON Formatter', category: 'everyday', icon: '{ }', status: 'live',
    title: 'JSON Formatter & Validator – Beautify, Minify, JSON to CSV',
    description: 'Format, validate and minify JSON with line and column errors, auto-fix for trailing commas and quotes, key sorting and JSON to CSV. Nothing is uploaded.',
    short: 'Beautify, validate, JSON to CSV.', keywords: 'json beautifier json validator json viewer minify json to csv' },

  // ---------- Planned (shown on /roadmap only) ----------
  { slug: 'background-remover', name: 'Background Remover', category: 'image', icon: '🪄', status: 'live', popular: true,
    title: 'Remove Background From Photo Free – HD, No Watermark',
    description: 'Remove the background from photos of people: transparent PNG, white passport background, any colour or blur. AI runs on your device. Free, HD.',
    short: 'Remove or replace photo backgrounds.', keywords: 'remove bg background eraser transparent png white background passport photo' },
  { slug: 'resume-builder', name: 'Resume Builder', category: 'student', icon: '📃', status: 'live', popular: true,
    title: 'Free Resume Builder – ATS-Friendly PDF, No Sign-Up, No Watermark',
    description: 'Build a professional ATS-friendly resume and download the PDF free. Live preview, 3 templates, no sign-up, no watermark, no paywall.',
    short: 'ATS-friendly resume PDF, truly free.', keywords: 'cv maker resume maker cv builder ats resume fresher resume' },
  { slug: 'passport-photo-maker', name: 'Passport Photo Maker', category: 'exam', icon: '🛂', status: 'live', popular: true,
    title: 'Passport Size Photo Maker – 4x6 Print Sheet, Free',
    description: 'Make passport and visa photos at home: 35x45 mm, 2x2 inch and more. Face guide, 300 DPI, 8 photos on a 4x6 sheet. Free, no upload.',
    short: 'Passport photos + 4×6 print sheet.', keywords: 'passport size photo visa photo 35x45 2x2 photo print' },
  { slug: 'image-to-text', name: 'Image to Text (OCR)', category: 'image', icon: '🔍', status: 'live', popular: true,
    title: 'Image to Text Converter (OCR) – English & Hindi, Free',
    description: 'Extract text from images, screenshots and scanned PDFs in English and Hindi. OCR runs in your browser: free, private, no sign-up.',
    short: 'Extract text from images and scans.', keywords: 'ocr extract text photo to text screenshot to text hindi ocr scanned pdf to text' },
  { slug: 'pdf-to-word', name: 'PDF to Word', category: 'pdf', icon: '📝', status: 'planned', title: '', description: '', short: 'Editable DOCX from PDF.' },
  { slug: 'word-to-pdf', name: 'Word to PDF', category: 'pdf', icon: '📄', status: 'planned', title: '', description: '', short: 'DOCX to PDF.' },
  { slug: 'video-to-gif', name: 'Video to GIF', category: 'video', icon: '🎞️', status: 'live',
    title: 'Video to GIF Converter – Make GIFs From MP4 Free',
    description: 'Turn a video clip into an animated GIF: choose start, end, frame rate and size. Free, no watermark, no upload.',
    short: 'Turn a clip into an animated GIF.', keywords: 'mp4 to gif gif maker animated gif' },
  { slug: 'audio-cutter', name: 'MP3 Cutter & Ringtone', category: 'video', icon: '🎶', status: 'live',
    title: 'MP3 Cutter & Ringtone Maker – Cut Audio Online Free',
    description: 'Cut MP3 and audio files with a waveform editor, add fade in/out and save as MP3 or iPhone M4R ringtone. Free, private, no upload.',
    short: 'Cut audio, fade, make ringtones.', keywords: 'ringtone maker cut mp3 audio trimmer m4r' },
  // ---------- YouTube creator tools (we never download videos or audio from YouTube) ----------
  { slug: 'youtube-thumbnail-downloader', name: 'YouTube Thumbnail Downloader', category: 'video', icon: '🖼️', status: 'live',
    title: 'YouTube Thumbnail Downloader – HD 1280×720, Free',
    description: 'Download the thumbnail of any YouTube video or Short in HD (1280×720) and every other size. Paste a link and save it in one tap. Free, no sign-up.',
    short: 'Save any video\'s thumbnail in HD.', keywords: 'yt thumbnail download youtube thumbnail grabber get thumbnail image shorts thumbnail hd thumbnail saver' },
  { slug: 'youtube-thumbnail-resizer', name: 'YouTube Thumbnail Resizer', category: 'video', icon: '📐', status: 'live',
    title: 'YouTube Thumbnail Resizer – 1280×720 Under 2 MB, Banner',
    description: 'Resize any photo to a YouTube thumbnail (1280×720, under 2 MB), channel banner (2560×1440 with safe area) or 800×800 profile picture. Free, private.',
    short: 'Thumbnail 1280×720, banner, profile photo.', keywords: 'youtube thumbnail size maker channel art banner size youtube profile picture size 1280x720 2560x1440 yt thumbnail' },
  { slug: 'youtube-money-calculator', name: 'YouTube Money Calculator', category: 'video', icon: '💸', status: 'live',
    title: 'YouTube Money Calculator India – Earnings per 1,000 Views',
    description: 'Estimate YouTube earnings per day, month and year from your views, for long videos or Shorts and Indian or foreign viewers, using 2026 RPM ranges.',
    short: 'Estimated earnings from your views.', keywords: 'youtube earning calculator youtube income rpm cpm youtube pay per view shorts earnings how much youtube pays yt money' },
  { slug: 'youtube-embed-code-generator', name: 'YouTube Embed Code Generator', category: 'video', icon: '🧩', status: 'live',
    title: 'YouTube Embed Code Generator – Responsive, Start Time',
    description: 'Create responsive YouTube embed code with start and end time, autoplay, loop, captions and privacy-enhanced mode. Copy it into WordPress or HTML.',
    short: 'Responsive embed code with start time.', keywords: 'embed youtube video iframe youtube embed html wordpress youtube autoplay loop yt embed' },
  { slug: 'youtube-timestamp-link-generator', name: 'YouTube Timestamp Link', category: 'video', icon: '⏱️', status: 'live',
    title: 'YouTube Timestamp Link Generator & Chapters Checker',
    description: 'Share a YouTube video from an exact time, remove tracking codes from share links, open Shorts in the normal player and check your video chapters.',
    short: 'Link to a moment, clean links, chapters.', keywords: 'youtube link with time start time share youtube at time chapters timestamps key moments shorts to normal video remove si yt link' },
  { slug: 'speech-to-text', name: 'Speech to Text', category: 'video', icon: '🗣️', status: 'planned', title: '', description: '', short: 'On-device Whisper transcription and subtitles.' },
  { slug: 'invoice-generator', name: 'GST Invoice Generator', category: 'finance', icon: '🧾', status: 'live', popular: true,
    title: 'GST Invoice Generator Free – PDF Tax Invoice With UPI QR',
    description: 'Create GST tax invoices with automatic CGST/SGST or IGST, amount in words and a UPI pay-now QR. Download PDF. Free, no login.',
    short: 'GST invoice PDF with UPI QR.', keywords: 'bill maker invoice maker tax invoice gst bill quotation' },
  { slug: 'quotation-generator', name: 'Quotation Generator', category: 'finance', icon: '📋', status: 'live',
    title: 'Quotation Generator – Free Quotation & Estimate PDF (GST Optional)',
    description: 'Create a professional quotation or estimate PDF with items, discount, optional GST, validity date and terms. Convert it to a GST invoice in one click. Free, no login.',
    short: 'Quotation PDF, one click to invoice.', keywords: 'quotation format estimate maker proforma quote generator price quotation pdf' },
  { slug: 'salary-slip-generator', name: 'Salary Slip Generator', category: 'finance', icon: '🧾', status: 'live',
    title: 'Salary Slip Generator – Free Payslip PDF (PF, PT, TDS, LOP)',
    description: 'Create a professional monthly payslip PDF with earnings, PF, professional tax, TDS, loss-of-pay days and net pay in words. Free, no sign-up.',
    short: 'Monthly payslip PDF for employees.', keywords: 'payslip generator pay slip format salary slip format pdf salary slip maker' },
  { slug: 'rent-receipt-generator', name: 'Rent Receipt Generator', category: 'finance', icon: '🏠', status: 'live',
    title: 'Rent Receipt Generator – Free PDF for HRA Claim',
    description: 'Generate monthly rent receipts for HRA claims with landlord PAN and revenue stamp box. Two receipts per A4 page. Free, private PDF.',
    short: 'Monthly rent receipts for HRA.', keywords: 'hra rent receipt format rent slip' },
  { slug: 'salary-calculator', name: 'Salary Calculator', category: 'finance', icon: '💼', status: 'live', popular: true,
    title: 'In-hand Salary Calculator – CTC to Take-home (FY 2026-27)',
    description: 'Convert CTC to monthly in-hand salary with basic, HRA, PF, gratuity, professional tax and income tax under the new or old regime.',
    short: 'CTC to monthly take-home pay.', keywords: 'ctc to in hand take home salary lpa salary breakup' },
  { slug: 'home-loan-prepayment-calculator', name: 'Loan Prepayment Calculator', category: 'finance', icon: '⏩', status: 'live',
    title: 'Home Loan Prepayment Calculator – Interest & Months Saved',
    description: 'See how much interest and time you save by prepaying your home loan: lump sum, extra monthly or yearly payments, reduce tenure or EMI.',
    short: 'Interest saved by prepaying a loan.', keywords: 'part payment prepayment foreclosure home loan' },
  { slug: 'bank-statement-analyzer', name: 'Bank Statement Analyzer', category: 'finance', icon: '📊', status: 'planned', title: '', description: '', short: 'Categorise spends from a PDF statement, on device.' },
];

const KIND = { text: 'text', gen: 'text', calc: 'calc', image: 'file', file: 'file', custom: 'text' } as const;
for (const d of MICRO) {
  if (TOOLS.some((t) => t.slug === d.slug)) throw new Error(`Micro tool ${d.slug} clashes with an existing tool`);
  TOOLS.push({ slug: d.slug, name: d.name, title: d.title, description: d.description, short: d.short, category: d.category, icon: d.icon, status: 'live', keywords: d.keywords, popular: d.popular, kind: KIND[d.kind], micro: true });
}

export const LIVE_TOOLS = TOOLS.filter((t) => t.status === 'live');

export function getTool(slug: string): Tool {
  const t = TOOLS.find((x) => x.slug === slug);
  if (!t) throw new Error(`Unknown tool slug: ${slug}. Add it to src/data/tools.ts`);
  return t;
}

export function getCategory(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id)!;
}

export function toolsIn(id: CategoryId): Tool[] {
  return LIVE_TOOLS.filter((t) => t.category === id);
}

/** Categories that have at least one live tool (empty ones get no tab, hub or sitemap entry). */
export const ACTIVE_CATEGORIES = CATEGORIES.filter((c) => LIVE_TOOLS.some((t) => t.category === c.id));

/** Related tools: same category first, then hand-picked cross-links. */
const CROSS_LINKS: Record<string, string[]> = {
  'resize-image-to-kb': ['exam-photo-resizer', 'signature-resizer', 'image-compressor'],
  'exam-photo-resizer': ['signature-resizer', 'passport-photo-maker', 'resize-image-to-kb'],
  'passport-photo-maker': ['exam-photo-resizer', 'resize-image-to-kb', 'crop-image'],
  'jpg-to-pdf': ['compress-pdf', 'merge-pdf', 'image-compressor'],
  'compress-pdf': ['merge-pdf', 'jpg-to-pdf', 'resize-image-to-kb'],
  'edit-pdf': ['sign-pdf', 'organize-pdf', 'compress-pdf'],
  'sign-pdf': ['edit-pdf', 'merge-pdf', 'compress-pdf'],
  'compress-video': ['trim-video', 'video-to-mp3', 'mov-to-mp4'],
  'youtube-thumbnail-downloader': ['youtube-thumbnail-resizer', 'youtube-embed-code-generator', 'youtube-timestamp-link-generator'],
  'youtube-thumbnail-resizer': ['youtube-thumbnail-downloader', 'background-remover', 'youtube-money-calculator'],
  'youtube-money-calculator': ['youtube-thumbnail-resizer', 'income-tax-calculator', 'youtube-timestamp-link-generator'],
  'youtube-embed-code-generator': ['youtube-timestamp-link-generator', 'youtube-thumbnail-downloader', 'qr-code-generator'],
  'youtube-timestamp-link-generator': ['youtube-embed-code-generator', 'youtube-thumbnail-downloader', 'youtube-money-calculator'],
  'income-tax-calculator': ['salary-calculator', 'hra-calculator', 'sip-calculator'],
  'ppp-salary-calculator': ['salary-needed-abroad', 'currency-converter', 'salary-calculator'],
  'salary-needed-abroad': ['ppp-salary-calculator', 'currency-converter', 'salary-calculator'],
  'currency-converter': ['ppp-salary-calculator', 'salary-calculator', 'sip-calculator'],
  'salary-calculator': ['income-tax-calculator', 'hra-calculator', 'sip-calculator'],
  'emi-calculator': ['home-loan-prepayment-calculator', 'loan-eligibility-calculator', 'loan-comparison-calculator', 'balance-transfer-calculator'],
  'home-loan-prepayment-calculator': ['emi-calculator', 'balance-transfer-calculator', 'loan-eligibility-calculator'],
  'upi-qr-code-generator': ['qr-code-generator', 'invoice-generator', 'gst-calculator'],
  'invoice-generator': ['quotation-generator', 'gst-calculator', 'upi-qr-code-generator'],
  'gst-calculator': ['invoice-generator', 'upi-qr-code-generator', 'income-tax-calculator'],
  'hra-calculator': ['rent-receipt-generator', 'income-tax-calculator', 'salary-calculator'],
  'rent-receipt-generator': ['hra-calculator', 'income-tax-calculator', 'salary-calculator'],
  'time-zone-converter': ['ppp-salary-calculator', 'currency-converter', 'salary-needed-abroad'],
  'unit-converter': ['percentage-calculator', 'emi-calculator', 'bmi-calculator'],
  'days-calculator': ['age-calculator', 'percentage-calculator', 'fd-calculator'],
  'json-formatter': ['word-counter', 'password-generator', 'qr-code-generator'],
  'nps-calculator': ['retirement-planner', 'epf-calculator', 'income-tax-calculator'],
  'retirement-planner': ['nps-calculator', 'sip-calculator', 'swp-calculator'],
  'unlock-pdf': ['protect-pdf', 'merge-pdf', 'compress-pdf'],
  'protect-pdf': ['unlock-pdf', 'sign-pdf', 'compress-pdf'],
  'compound-interest-calculator': ['simple-interest-calculator', 'fd-calculator', 'sip-calculator'],
  'simple-interest-calculator': ['compound-interest-calculator', 'emi-calculator', 'percentage-calculator'],
  'inflation-calculator': ['retirement-planner', 'sip-calculator', 'compound-interest-calculator'],
  'salary-slip-generator': ['salary-calculator', 'invoice-generator', 'rent-receipt-generator'],
  'quotation-generator': ['invoice-generator', 'gst-calculator', 'discount-calculator'],
  'discount-calculator': ['percentage-calculator', 'gst-calculator', 'unit-converter'],
  'attendance-calculator': ['cgpa-to-percentage', 'text-to-handwriting', 'percentage-calculator'],
};

export function relatedTools(slug: string, n = 6): Tool[] {
  const me = getTool(slug);
  const picked = (CROSS_LINKS[slug] || []).map(getTool);
  const same = LIVE_TOOLS.filter((t) => t.category === me.category && t.slug !== slug);
  const out: Tool[] = [];
  for (const t of [...picked, ...same]) if (!out.includes(t) && t.slug !== slug) out.push(t);
  return out.slice(0, n);
}
