import { Modal } from '@/components/ui/Primitives';

export function PhotoLightbox({ photo, title, onClose }) {
  return (
    <Modal
      open={!!photo}
      onClose={onClose}
      title={title}
      maxWidth="max-w-4xl"
    >
      {photo && (
        <img
          src={photo}
          alt={title}
          className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
        />
      )}
    </Modal>
  );
}
