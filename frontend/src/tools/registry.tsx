import { lazy, Suspense } from 'react';
import type { ToolDef } from '../data/tools';
import type { SiteConfig } from '../lib/config';

const O = () => import('./OrganizeTools'); const C = () => import('./ConvertTools'); const I = () => import('./ImageTools');
const S = () => import('./CscTools'); const E = () => import('./EditTools'); const R = () => import('./OcrTools');
const CM = () => import('./CompareTool'); const A = () => import('./AiTools');
const L = (f: () => Promise<any>, k: string) => lazy<React.ComponentType<any>>(() => f().then((m) => ({ default: m[k] })));

const Merge = L(O, 'MergeTool'), Split = L(O, 'SplitTool'), Range = L(O, 'RangeTool'), PageEd = L(O, 'PageEditorTool'), Nums = L(O, 'PageNumbersTool'),
  Wm = L(O, 'WatermarkTool'), Size = L(O, 'PageSizeTool'), Print = L(O, 'PrintPrepTool'), Simple = L(O, 'SimpleTransformTool'), Repair = L(O, 'RepairTool'), Info = L(O, 'InfoTool'),
  ToImg = L(C, 'PdfToImageTool'), FromImg = L(C, 'ImagesToPdfTool'), Compress = L(C, 'CompressTool'), Server = L(C, 'ServerTool'),
  ImgBatch = L(I, 'ImageBatchTool'), Crop = L(I, 'CropTool'),
  Passport = L(S, 'PassportPhotoTool'), Sig = L(S, 'SignatureResizerTool'), IdCard = L(S, 'IdCardTool'), DocPrep = L(S, 'DocPrepTool'),
  Editor = L(E, 'EditorTool'), Ocr = L(R, 'OcrTool'), Compare = L(CM, 'CompareTool'), Ai = L(A, 'AiTool');

export function ToolRenderer({ tool, config }: { tool: ToolDef; config: SiteConfig }) {
  const p = { tool };
  const el = (() => {
    if (tool.status === 'server') return <Server {...p} serverAvailable={config.serverAvailable} />;
    if (tool.status === 'ai') return <Ai {...p} serverAvailable={config.serverAvailable} aiConfigured={config.aiConfigured} />;
    switch (tool.id) {
      case 'merge-pdf': return <Merge {...p} />;
      case 'split-pdf': return <Split {...p} />;
      case 'extract-pages': case 'delete-pages': case 'duplicate-pages': return <Range key={tool.id} {...p} />;
      case 'rotate-pdf': case 'rearrange-pages': return <PageEd key={tool.id} {...p} />;
      case 'add-page-numbers': return <Nums {...p} />;
      case 'watermark-pdf': return <Wm {...p} />;
      case 'page-size': return <Size {...p} />;
      case 'print-prep': return <Print {...p} />;
      case 'remove-metadata': return <Simple {...p} />;
      case 'repair-pdf': return <Repair {...p} />;
      case 'pdf-info': case 'pdf-metadata': return <Info key={tool.id} {...p} />;
      case 'compress-pdf': return <Compress {...p} />;
      case 'document-resize': return <Compress {...p} targetDefault />;
      case 'pdf-to-jpg': case 'pdf-to-png': return <ToImg key={tool.id} {...p} />;
      case 'jpg-to-pdf': case 'png-to-pdf': case 'images-to-pdf': return <FromImg key={tool.id} {...p} />;
      case 'scan-to-pdf': return <FromImg {...p} frontBack />;
      case 'image-compressor': case 'image-resizer': case 'jpg-to-png': case 'png-to-jpg': return <ImgBatch key={tool.id} {...p} />;
      case 'image-cropper': return <Crop {...p} />;
      case 'passport-photo': return <Passport {...p} />;
      case 'signature-resizer': return <Sig {...p} />;
      case 'id-card-pdf': return <IdCard {...p} />;
      case 'certificate-pdf': return <DocPrep {...p} />;
      case 'edit-pdf': case 'sign-pdf': case 'redact-pdf': return <Editor key={tool.id} {...p} />;
      case 'ocr-pdf': case 'image-to-text': case 'searchable-pdf': return <Ocr key={tool.id} {...p} />;
      case 'compare-pdf': return <Compare {...p} />;
      default: return <p className="text-red-600">This tool is not implemented yet.</p>;
    }
  })();
  return <Suspense fallback={<p className="text-slate-500">Loading tool…</p>}>{el}</Suspense>;
}
