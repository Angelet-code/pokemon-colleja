import { createBrowserRouter, RouterProvider } from 'react-router';
import { AnimationGalleryPage } from '../features/animations/AnimationGalleryPage';
import { BattlePage } from '../features/battle/BattlePage';
import { BenchPage } from '../features/bench/BenchPage';
import { CalculatorPage } from '../features/calc/CalculatorPage';
import { CollectionPage } from '../features/collection/CollectionPage';
import { ReplaysPage } from '../features/replays/ReplaysPage';
import { ReplayViewerPage } from '../features/replays/ReplayViewerPage';
import { SetupPage } from '../features/setup/SetupPage';
import { OPPONENT_DESTINATION, TEAM_DESTINATION } from '../features/teams/editor-destination';
import { MetagameSection } from '../features/teams/MetagameSection';
import { OpponentsPage } from '../features/teams/OpponentsPage';
import { TeamEditorPage } from '../features/teams/TeamEditorPage';
import { TeamsPage } from '../features/teams/TeamsPage';
import { HAS_SERVER } from '../lib/backend';
import { Layout } from './Layout';

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <SetupPage /> },
      { path: '/combate', element: <BattlePage /> },
      { path: '/equipos', element: <TeamsPage /> },
      { path: '/equipos/nuevo', element: <TeamEditorPage destination={TEAM_DESTINATION} /> },
      { path: '/equipos/:id', element: <TeamEditorPage destination={TEAM_DESTINATION} /> },
      { path: '/rivales', element: <OpponentsPage /> },
      { path: '/rivales/nuevo', element: <TeamEditorPage destination={OPPONENT_DESTINATION} /> },
      { path: '/rivales/:id', element: <TeamEditorPage destination={OPPONENT_DESTINATION} /> },
      { path: '/meta', element: <MetagameSection /> },
      { path: '/pc', element: <CollectionPage /> },
      // The bench needs the local server (worker threads): not in the static web.
      ...(HAS_SERVER ? [{ path: '/banco', element: <BenchPage /> }] : []),
      { path: '/calculadora', element: <CalculatorPage /> },
      { path: '/replays', element: <ReplaysPage /> },
      { path: '/replays/:id', element: <ReplayViewerPage /> },
      { path: '/animaciones', element: <AnimationGalleryPage /> },
      { path: '*', element: <SetupPage /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
