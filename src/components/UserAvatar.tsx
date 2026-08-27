import React from 'react';
import { Avatar } from 'react-native-paper';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { isRemoteImageUrl } from '../services/cloudinaryUpload';

type UserAvatarProps = {
  size: number;
  style?: object;
  iconColor?: string;
};

/**
 * Live admin avatar: prefers Firestore userProfile.photoURL (onSnapshot),
 * falls back to Auth photoURL. Re-renders whenever either source updates.
 */
export function UserAvatar({ size, style, iconColor }: UserAvatarProps) {
  const { user } = useAuth();
  const { userProfile } = useData();
  const photoURL = userProfile?.photoURL || user?.photoURL || null;

  if (photoURL && isRemoteImageUrl(photoURL)) {
    return (
      <Avatar.Image
        key={photoURL}
        size={size}
        source={{ uri: photoURL }}
        style={style}
      />
    );
  }

  return <Avatar.Icon size={size} icon="account" style={style} color={iconColor} />;
}
