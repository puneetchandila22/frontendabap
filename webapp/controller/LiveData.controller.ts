import Controller from "sap/ui/core/mvc/Controller";
import UIComponent from "sap/ui/core/UIComponent";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";

const OAUTH_CLIENT_ID = "sb-na-171dbad3-bfd9-4183-b775-835248090a7b!a609319";
const OAUTH_CLIENT_SECRET = "741956d5-62f3-49d9-8bc6-ea0785e2f32b$l20C0hUuwllrUzcZr6M-jijw15GghBURDweaXc-_f3E=";
const OAUTH_TOKEN_PATH = "/oauth/oauth/token";

/** Default JWT token for Live Data API (same token used consistently) */
const DEFAULT_JWT_TOKEN =
    "123"
/**
 * @namespace ashu.ashu.controller  
 */
export default class LiveData extends Controller {  

    public onInit(): void {
        const view = this.getView();
        if (!view) {
            return;
        }
        const liveModel = new JSONModel({
            machines: [],
            connectionStatusText: "OFFLINE",
            connectionStatusState: "Error",
            lastUpdated: "-",
            tokenInput: this.getAuthToken()
        });
        view.setModel(liveModel, "live");
        void this.loadLiveData();
    }

    public onSideItemPress(oEvent: any): void {
        const item = oEvent.getParameter("listItem") as any;
        const title = item.getTitle && item.getTitle();
        const router = (this.getOwnerComponent() as UIComponent).getRouter();

        if (title === "Monitoring-Dashboard") {
            router.navTo("dashboard");
        } else if (title === "Live Data") {
            router.navTo("liveData");
        } else if (title === "Supervisor") {
            router.navTo("supervisor");
        } else if (title === "Employees") {
            router.navTo("employees");
        } else if (title === "Machine History") {
            router.navTo("machineHistory");
        } else if (title === "Resources") {
            router.navTo("resources");
        } else if (title === "Machine Info") {
            router.navTo("machineInfo");
        } else if (title === "Stoppage Info") {
            router.navTo("stoppageInfo");
        } else if (title === "Requests") {
            router.navTo("requests");
        } else if (title === "Kontrolix-AI") {
            router.navTo("kontrolixAI");
        } else if (title === "My Profile") {
            router.navTo("myProfile");
        }
    }

    public onLogout(): void {
        const router = (this.getOwnerComponent() as UIComponent).getRouter();
        router.navTo("login");
    }

    public onSignOut(): void {
        this.onLogout();
    }

    public onRefreshLiveData(): void {
        void this.loadLiveData(true);
    }

    public onSaveToken(): void {
        const view = this.getView();
        if (!view) {
            return;
        }
        const model = view.getModel("live") as JSONModel;
        const token = String(model.getProperty("/tokenInput") || "").trim();

        if (!token) {
            MessageToast.show("Please enter token first");
            return;
        }

        window.localStorage.setItem("machineApiToken", token);
        MessageToast.show("Token saved");
        void this.loadLiveData(true);
    }

    public onClearToken(): void {
        window.localStorage.removeItem("machineApiToken");
        window.sessionStorage.removeItem("machineApiToken");

        const view = this.getView();
        if (!view) {
            return;
        }
        const model = view.getModel("live") as JSONModel;
        model.setProperty("/tokenInput", "");
        model.setProperty("/machines", []);
        model.setProperty("/connectionStatusText", "TOKEN MISSING");
        model.setProperty("/connectionStatusState", "Warning");
        model.setProperty("/lastUpdated", "-");
        MessageToast.show("Token cleared");
    }

    private async loadLiveData(showToast = false): Promise<void> {  
        const view = this.getView();
        if (!view) {
            return;
        }
        const model = view.getModel("live") as JSONModel;
        const authToken = await this.resolveAuthToken();

        if (!authToken) {
            model.setProperty("/connectionStatusText", "TOKEN MISSING");
            model.setProperty("/connectionStatusState", "Warning");
            if (showToast) {
                MessageToast.show("machineApiToken not found in browser storage");
            }
            return;
        }

        try {
            const response = await fetch(
                "/sap/opu/odata4/sap/zmachine_sb/srvd_a2x/sap/zmachine_sd/0001/Machine?$top=500",
                {
                    method: "GET",
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${authToken}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const payload = await response.json() as {
                value?: Array<Record<string, any>>;
            };
            const rows = payload.value || [];
            const latestRows = this.getLatestRowsByDevice(rows);
            const cards = latestRows.map((row) => this.toCardData(row));

            model.setProperty("/machines", cards);
            model.setProperty("/connectionStatusText", "ONLINE");
            model.setProperty("/connectionStatusState", "Success");
            model.setProperty("/lastUpdated", new Date().toLocaleString());

            if (showToast) {
                MessageToast.show("Live data refreshed");
            }
        } catch (error) {
            model.setProperty("/connectionStatusText", "OFFLINE");
            model.setProperty("/connectionStatusState", "Error");
            if (showToast) {
                MessageToast.show("Failed to load live data");
            }
            // keep previous data if API fails
            // eslint-disable-next-line no-console
            console.error("Live data API error:", error);
        }
    }

    private getAuthToken(): string {
        return (
            window.localStorage.getItem("machineApiToken") ||
            window.sessionStorage.getItem("machineApiToken") ||
            ""
        );
    }

    private async resolveAuthToken(): Promise<string> {
        const manualToken = this.getAuthToken();
        if (manualToken) {
            return manualToken;
        }

        try {
            const basic = window.btoa(`${OAUTH_CLIENT_ID}:${OAUTH_CLIENT_SECRET}`);
            const tokenResponse = await fetch(OAUTH_TOKEN_PATH, {
                method: "POST",
                headers: {
                    "Authorization": `Basic ${basic}`,
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Accept": "application/json"
                },
                body: "grant_type=client_credentials"
            });

            if (!tokenResponse.ok) {
                throw new Error(`Token API failed with ${tokenResponse.status}`);
            }

            const tokenPayload = await tokenResponse.json() as {
                access_token?: string;
            };
            const accessToken = String(tokenPayload.access_token || "").trim();

            if (!accessToken) {
                return "";
            }

            window.localStorage.setItem("machineApiToken", accessToken);
            const model = this.getView()?.getModel("live") as JSONModel | undefined;
            model?.setProperty("/tokenInput", accessToken);
            return accessToken;
        } catch (error) {
            // eslint-disable-next-line no-console
            console.error("Token generation failed:", error);
            return "";
        }
    }

    private getLatestRowsByDevice(rows: Array<Record<string, any>>): Array<Record<string, any>> {
        const latestMap: Record<string, Record<string, any>> = {};

        rows.forEach((row) => {
            const deviceId = String(row.DeviceId || "UNKNOWN");
            const currentTs = this.toTimestampMs(row.Timestamp);
            const existing = latestMap[deviceId];
            const existingTs = existing ? this.toTimestampMs(existing.Timestamp) : -1;

            if (!existing || currentTs >= existingTs) {
                latestMap[deviceId] = row;
            }
        });

        return Object.values(latestMap).sort(
            (a, b) => this.toTimestampMs(b.Timestamp) - this.toTimestampMs(a.Timestamp)
        );
    }

    private toTimestampMs(timestampValue: unknown): number {
        if (!timestampValue) {
            return 0;
        }
        let ts = String(timestampValue).trim();
        ts = ts.replace(" UT", "Z");
        if (ts.includes(" ") && !ts.includes("T")) {
            ts = ts.replace(" ", "T");
        }
        const parsed = Date.parse(ts);
        return Number.isNaN(parsed) ? 0 : parsed;
    }

    private toCardData(row: Record<string, any>): Record<string, string> {
        let alarm = "NONE";
        try {
            const parameters = row.Parameters ? JSON.parse(String(row.Parameters)) : {};
            alarm = String(parameters.ALARM || "NONE");
        } catch (_error) {
            alarm = "NONE";
        }

        const status = String(row.Status || "UNKNOWN");
        const statusUpper = status.toUpperCase();
        const statusState =
            statusUpper === "RUNNING" ? "Success" :
                statusUpper === "WARNING" ? "Warning" :
                    "Error";

        const alarmState =
            alarm === "NONE" ? "Success" :
                alarm.includes("WARN") ? "Warning" :
                    "Error";

        return {
            deviceId: String(row.DeviceId || "-"),
            subLine: `${String(row.Companyname || "-")} · ${String(row.Plantname || "-")} · ${String(row.Linenumber || "-")}`,
            status: statusUpper,
            statusState,
            model: `Model: ${String(row.PlcModel || "-")}`,
            partNo: `Part No: ${String(row.PartNo || "-")}`,
            material: `Material: ${String(row.MaterialCode || "-")}`,
            alarm: `Alarm: ${alarm}`,
            alarmState,
            timestamp: `Updated: ${String(row.Timestamp || "-")}`
        };
    }
}
        
