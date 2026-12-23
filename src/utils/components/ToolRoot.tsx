import Alert from "@mui/material/Alert";
import { SnackbarProvider } from "notistack";
import React from "react";

import DetailsSnackbar from "./DetailsSnackbar";

class ToolErrorBoundary extends React.Component<React.PropsWithChildren, { error: Error | null }> {
    state = { error: null as Error | null };

    static getDerivedStateFromError(error: Error) {
        return { error };
    }

    render() {
        return this.state.error ? (
            <Alert severity="error">
                This tool stopped working: {String(this.state.error.message ?? this.state.error)}. Close it with x and
                open it again.
            </Alert>
        ) : (
            this.props.children
        );
    }
}

export default function ToolRoot({ children }: React.PropsWithChildren) {
    return (
        // rendered in the body, otherwise messages sit behind the dialogs
        <SnackbarProvider
            dense
            maxSnack={5}
            domRoot={document.body}
            Components={{
                detailsFile: DetailsSnackbar
            }}>
            <ToolErrorBoundary>{children}</ToolErrorBoundary>
        </SnackbarProvider>
    );
}
