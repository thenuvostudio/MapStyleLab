import type { FileService } from './io/fileService';
import { EditSide } from './ui/editor/EditSide';
import { MapPane } from './ui/MapPane';
import { SplitView } from './ui/SplitView';

/** Desktop layout: the map on the left, the editor on the right. */
export default function App({ files }: { files?: FileService }) {
  return <SplitView left={<MapPane />} right={<EditSide files={files} />} />;
}
