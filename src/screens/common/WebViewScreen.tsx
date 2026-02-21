import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, ActivityIndicator } from 'react-native-paper';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';

export const WebViewScreen = ({ navigation, route }: any) => {
    const { url, title } = route.params || { url: 'https://google.com', title: 'Browser' };
    const [loading, setLoading] = React.useState(true);

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <Appbar.Header style={{ backgroundColor: 'white' }}>
                <Appbar.BackAction onPress={() => navigation.goBack()} />
                <Appbar.Content title={title} />
            </Appbar.Header>
            <View style={styles.webViewContainer}>
                <WebView
                    source={{ uri: url }}
                    onLoad={() => setLoading(false)}
                    onLoadStart={() => setLoading(true)}
                    style={{ flex: 1 }}
                />
                {loading && (
                    <View style={styles.loading}>
                        <ActivityIndicator size="large" color={Colors.primary} />
                    </View>
                )}
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: 'white' },
    webViewContainer: { flex: 1 },
    loading: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.8)'
    }
});
