import Controller from "sap/ui/core/mvc/Controller";
import UIComponent from "sap/ui/core/UIComponent";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageToast from "sap/m/MessageToast";

/**
 * @namespace ashu.ashu.controller
 */
export default class MachineHistory extends Controller {

    public onInit(): void {
        const view = this.getView();
        if (!view) {
            return;
        }

        const mhModel = new JSONModel({
            rows: [],
            connectionStatusText: "OFFLINE",
            connectionStatusState: "Error",
            lastUpdated: "-",
            rowCount: 0
        });

        view.setModel(mhModel, "mh");
        void this.loadMachineHistory();
    }

    public onRefreshMachineHistory(): void {
        void this.loadMachineHistory(true);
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

    private async loadMachineHistory(showToast = false): Promise<void> {
        const view = this.getView();
        if (!view) {
            return;
        }
        const model = view.getModel("mh") as JSONModel;

        const authToken = this.getAuthToken();
        if (!authToken) {
            model.setProperty("/connectionStatusText", "TOKEN MISSING");
            model.setProperty("/connectionStatusState", "Warning");
            if (showToast) {
                MessageToast.show("machineApiToken not found in browser storage");
            }
            return;
        }

        const basePath = "/sap/opu/odata4/sap/zmachine_sb/srvd_a2x/sap/zmachine_sd/0001/";
        let nextUrl = `${basePath}Machine?$top=500`;
        const allRows: Array<Record<string, any>> = [];

        try {
            // Follow OData paging if server provides nextLink
            for (let safety = 0; safety < 50 && nextUrl; safety++) {
                const res = await fetch(nextUrl, {
                    method: "GET",
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${authToken}`
                    }
                });

                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }

                const payload = await res.json() as {
                    value?: Array<Record<string, any>>;
                    "@odata.nextLink"?: string;
                    "odata.nextLink"?: string;
                };

                allRows.push(...(payload.value || []));

                const maybeNext = payload["@odata.nextLink"] || payload["odata.nextLink"] || "";
                if (!maybeNext) {
                    nextUrl = "";
                    break;
                }

                // nextLink could be absolute; convert to relative if same-origin
                try {
                    const parsed = new URL(maybeNext, window.location.origin);
                    nextUrl = parsed.pathname + parsed.search;
                } catch (_e) {
                    nextUrl = maybeNext;
                }
            }

            model.setProperty("/rows", allRows);
            model.setProperty("/rowCount", allRows.length);
            model.setProperty("/connectionStatusText", "ONLINE");
            model.setProperty("/connectionStatusState", "Success");
            model.setProperty("/lastUpdated", new Date().toLocaleString());

            if (showToast) {
                MessageToast.show(`Loaded ${allRows.length} rows`);
            }
        } catch (error) {
            model.setProperty("/connectionStatusText", "OFFLINE");
            model.setProperty("/connectionStatusState", "Error");
            if (showToast) {
                MessageToast.show("Failed to load machine history");
            }
            // eslint-disable-next-line no-console
            console.error("Machine history API error:", error);
        }
    }

    private getAuthToken(): string {
        return (
            window.localStorage.getItem("machineApiToken") ||
            window.sessionStorage.getItem("machineApiToken") ||
            ""
        );
    }
}

