import { Navigate, RouteObject } from 'react-router-dom';
import { lazy } from 'react';

// BenitoTools: home e pagine per tipo di file al posto di pages/home e pages/tools-by-category
const Home = lazy(() => import('../benito/workspace/HomePage'));
const TypePage = lazy(() => import('../benito/workspace/TypePage'));
const ToolsByCategory = lazy(() =>
  import('../benito/workspace/TypePage').then((m) => ({
    default: m.CategoryRedirect
  }))
);
const FotoWorkspace = lazy(
  () => import('../benito/workspace/foto/FotoWorkspace')
);
const VideoWorkspace = lazy(
  () => import('../benito/workspace/video/VideoWorkspace')
);
const AudioWorkspace = lazy(
  () => import('../benito/workspace/audio/AudioWorkspace')
);
const PdfWorkspace = lazy(() => import('../benito/workspace/pdf/PdfWorkspace'));
const HistoryPage = lazy(() => import('../benito/pages/HistoryPage'));
const SettingsPage = lazy(() => import('../benito/pages/SettingsPage'));
const SharePage = lazy(() => import('../benito/pages/SharePage'));

const routes: RouteObject[] = [
  {
    path: '/',
    element: <Home />
  },
  {
    path: '/categories/:categoryName',
    element: <ToolsByCategory />
  },
  { path: '/pdf', element: <PdfWorkspace /> },
  { path: '/foto', element: <FotoWorkspace /> },
  { path: '/video', element: <VideoWorkspace /> },
  { path: '/audio', element: <AudioWorkspace /> },
  { path: '/tipo/:kind', element: <TypePage /> },
  { path: '/cronologia', element: <HistoryPage /> },
  { path: '/impostazioni', element: <SettingsPage /> },
  { path: '/condividi', element: <SharePage /> },
  {
    path: '*',
    element: <Navigate to="404" />
  }
];

export default routes;
