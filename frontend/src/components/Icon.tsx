import {
  Combine, Scissors, FileOutput, FileMinus, RotateCw, ArrowDownUp, Hash, Copy, Minimize2, FileImage, Image, FilePlus2, FilePlus,
  FileText, FileType, Sheet, Table, Presentation, MonitorPlay, Code, Archive, PenLine, Signature, Stamp, Lock, Unlock, EyeOff,
  SquareX, BadgeCheck, ScanText, TextSelect, FileSearch, GitCompare, Tags, Ruler, Wrench, Info, Printer, UserSquare, PenTool,
  ScanLine, IdCard, Award, FileDown, ImageDown, Scaling, Crop, RefreshCw, RefreshCcw, Images, MessagesSquare, ListCollapse,
  Languages, ListChecks, Scale, LayoutGrid, ArrowLeftRight, ShieldCheck, BadgeIndianRupee, Sparkles, type LucideProps
} from 'lucide-react';

const MAP: Record<string, React.ComponentType<LucideProps>> = {
  Combine, Scissors, FileOutput, FileMinus, RotateCw, ArrowDownUp, Hash, Copy, Minimize2, FileImage, Image, FilePlus2, FilePlus,
  FileText, FileType, Sheet, Table, Presentation, MonitorPlay, Code, Archive, PenLine, Signature, Stamp, Lock, Unlock, EyeOff,
  SquareX, BadgeCheck, ScanText, TextSelect, FileSearch, GitCompare, Tags, Ruler, Wrench, Info, Printer, UserSquare, PenTool,
  ScanLine, IdCard, Award, FileDown, ImageDown, Scaling, Crop, RefreshCw, RefreshCcw, Images, MessagesSquare, ListCollapse,
  Languages, ListChecks, Scale, LayoutGrid, ArrowLeftRight, ShieldCheck, BadgeIndianRupee, Sparkles
};

export default function Icon({ name, ...p }: { name: string } & LucideProps) {
  const C = MAP[name] ?? FileText;
  return <C aria-hidden {...p} />;
}
