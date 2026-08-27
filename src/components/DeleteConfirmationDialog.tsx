import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button, Portal, Modal } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import i18n from '../i18n';

interface DeleteConfirmationDialogProps {
    visible: boolean;
    onDismiss: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    loading?: boolean;
}

export const DeleteConfirmationDialog: React.FC<DeleteConfirmationDialogProps> = ({
    visible,
    onDismiss,
    onConfirm,
    title,
    message,
    confirmLabel,
    cancelLabel,
    loading = false,
}) => {
    return (
        <Portal>
            <Modal
                visible={visible}
                onDismiss={onDismiss}
                contentContainerStyle={styles.modal}
            >
                <View style={styles.iconContainer}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={64} color={Colors.error} />
                </View>
                <Text variant="titleLarge" style={styles.title}>{title}</Text>
                <Text variant="bodyMedium" style={styles.message}>{message}</Text>

                <View style={styles.actions}>
                    <Button
                        mode="outlined"
                        onPress={onDismiss}
                        style={styles.button}
                        textColor={Colors.textSecondary}
                        disabled={loading}
                    >
                        {cancelLabel || i18n.t('common.cancel')}
                    </Button>
                    <Button
                        mode="contained"
                        onPress={onConfirm}
                        style={[styles.button, { backgroundColor: Colors.error }]}
                        loading={loading}
                        disabled={loading}
                    >
                        {confirmLabel || i18n.t('common.delete')}
                    </Button>
                </View>
            </Modal>
        </Portal>
    );
};

const styles = StyleSheet.create({
    modal: {
        backgroundColor: 'white',
        padding: 24,
        margin: 30,
        borderRadius: 24,
        alignItems: 'center',
        elevation: 5,
        maxWidth: 400,
        width: '100%',
        alignSelf: 'center',
    },
    iconContainer: {
        marginBottom: 16,
    },
    title: {
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        color: '#666',
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 20,
    },
    actions: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },
    button: {
        flex: 1,
        borderRadius: 12,
    },
});
