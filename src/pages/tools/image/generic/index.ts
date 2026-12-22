import { tool as splitImage } from './split/meta';
import { tool as resizeImage } from './resize/meta';
import { tool as compressImage } from './compress/meta';
import { tool as changeColors } from './change-colors/meta';
import { tool as removeBackground } from './remove-background/meta';
import { tool as cropImage } from './crop/meta';
import { tool as changeOpacity } from './change-opacity/meta';
import { tool as createTransparent } from './create-transparent/meta';
import { tool as imageToText } from './image-to-text/meta';
import { tool as qrCodeGenerator } from './qr-code/meta';
import { tool as rotateImage } from './rotate/meta';
import { tool as imageEditor } from './editor/meta';
import { tool as watermark } from './watermark/meta';
// BenitoTools
import { tool as benitoQrReader } from '../../../../benito/tools/qr-reader/meta';
import { tool as benitoPalette } from '../../../../benito/tools/palette/meta';
import { tool as benitoCompare } from '../../../../benito/tools/image-compare/meta';
import { tool as benitoPhotoPrivacy } from '../../../../benito/tools/photo-privacy/meta';
import { tool as benitoSocialCrop } from '../../../../benito/tools/social-crop/meta';

export const imageGenericTools = [
  benitoPalette,
  benitoCompare,
  benitoQrReader,
  benitoPhotoPrivacy,
  benitoSocialCrop,
  imageEditor,
  resizeImage,
  compressImage,
  removeBackground,
  cropImage,
  changeOpacity,
  changeColors,
  createTransparent,
  imageToText,
  qrCodeGenerator,
  rotateImage,
  watermark,
  splitImage
];
