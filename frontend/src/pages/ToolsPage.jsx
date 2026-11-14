import { Suspense, lazy } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { SkeletonStats } from '../components/Skeleton';

/**
 * Khu "Công cụ AI": giữ nguyên 3 URL /tools/research, /tools/content, /tools/compliance (route /tools/:tool không đổi).
 * Mỗi công cụ là một trang riêng trả lời một câu hỏi nghiệp vụ; phần dùng chung ở pages/tools/shared.jsx.
 */
const PAGES = {
  research: lazy(() => import('./tools/ResearchToolPage')),
  content: lazy(() => import('./tools/ContentToolPage')),
  compliance: lazy(() => import('./tools/ComplianceToolPage')),
};

export default function ToolsPage() {
  const { tool } = useParams();
  const Page = PAGES[tool];
  if (!Page) return <Navigate to="/tools/research" replace />;
  return (
    <Suspense fallback={<div className="page"><SkeletonStats /></div>}>
      <Page key={tool} />
    </Suspense>
  );
}
