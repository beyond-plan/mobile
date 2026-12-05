import * as DocumentPicker from 'expo-document-picker';
import { useRef, useState } from 'react';

import { MAX_PHOTO_BYTES, saveProfile, validateDisplayName, type PhotoChange, type Profile } from '@/data/profile';
import { preparePhoto } from '@/lib/preparePhoto';
import { getSupabaseClient } from '@/lib/supabase/client';

import { EditProfileScreen } from './EditProfileScreen';

const PICKABLE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

type Props = { userId: string; email: string; profile: Profile; onDone: () => void };

/** Holds the edits until Save; choosing or removing a photo changes nothing on the server by itself. */
export function EditProfileContainer({ userId, email, profile, onDone }: Props) {
  const [name, setName] = useState(profile.displayName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<PhotoChange>({ kind: 'keep' });
  const [photoUrl, setPhotoUrl] = useState(profile.photoUrl);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Guard a second tap landing before the disabled state has rendered.
  const busy = useRef(false);

  async function onChoosePhoto() {
    if (busy.current) return;
    busy.current = true;
    setErrorMessage(null);
    setPreparingPhoto(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: PICKABLE_TYPES, copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets[0]) return;
      const prepared = await preparePhoto(result.assets[0].uri);
      if (prepared.body.byteLength > MAX_PHOTO_BYTES) {
        setErrorMessage('That picture is too large. Please choose another.');
        return;
      }
      setPhoto({ kind: 'new', body: prepared.body });
      setPhotoUrl(prepared.uri);
    } catch (error) {
      console.warn('Failed to prepare a photo:', error);
      setErrorMessage("Couldn't use that picture. Please try another.");
    } finally {
      busy.current = false;
      setPreparingPhoto(false);
    }
  }

  async function onSave() {
    if (busy.current) return;
    const invalid = validateDisplayName(name);
    setNameError(invalid);
    if (invalid) return;
    busy.current = true;
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveProfile(getSupabaseClient(), userId, { displayName: name, photo, previousPhotoPath: profile.photoPath });
      onDone();
    } catch (error) {
      console.warn('Failed to save the profile:', error);
      setErrorMessage("Couldn't save your profile. Please try again.");
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <EditProfileScreen
      name={name}
      onNameChange={(value) => {
        setName(value);
        setNameError(null);
      }}
      nameError={nameError}
      email={email}
      photoUrl={photoUrl}
      onChoosePhoto={onChoosePhoto}
      onRemovePhoto={() => {
        setPhoto({ kind: 'remove' });
        setPhotoUrl(null);
      }}
      preparingPhoto={preparingPhoto}
      saving={saving}
      errorMessage={errorMessage}
      onSave={onSave}
      onBack={onDone}
    />
  );
}
