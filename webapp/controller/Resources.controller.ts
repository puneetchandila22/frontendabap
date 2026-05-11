import Controller from "sap/ui/core/mvc/Controller";
import UIComponent from "sap/ui/core/UIComponent";
import MessageToast from "sap/m/MessageToast";
import VBox from "sap/m/VBox";
import JSONModel from "sap/ui/model/json/JSONModel";

/**
 * @namespace ashu.ashu.controller
 */
export default class Resources extends Controller {

    public onInit(): void {
        const view = this.getView();
        if (!view) return;

        const resourcesModel = new JSONModel({
            rows: [],
            rowCount: 0,
            connectionStatusText: "OFFLINE",
            connectionStatusState: "Error",
            lastUpdated: "-",
            form: {
                ResourceId: "",
                ResName: "",
                ResType: "",
                Specification: "",
                CustomId: ""
            }
        });

        view.setModel(resourcesModel, "res");
        void this.loadResources();
    }

    public onSideItemPress(oEvent: any): void {
        const item = oEvent.getParameter("listItem") as any;
        const title = item.getTitle && item.getTitle();
        const router = (this.getOwnerComponent() as UIComponent).getRouter();

        if (title === "Monitoring-Dashboard") router.navTo("dashboard");
        else if (title === "Live Data") router.navTo("liveData");
        else if (title === "Supervisor") router.navTo("supervisor");
        else if (title === "Employees") router.navTo("employees");
        else if (title === "Machine History") router.navTo("machineHistory");
        else if (title === "Resources") router.navTo("resources");
        else if (title === "Machine Info") router.navTo("machineInfo");
        else if (title === "Stoppage Info") router.navTo("stoppageInfo");
        else if (title === "Requests") router.navTo("requests");
        else if (title === "Kontrolix-AI") router.navTo("kontrolixAI");
        else if (title === "My Profile") router.navTo("myProfile");
    }

    public onLogout(): void {
        const router = (this.getOwnerComponent() as UIComponent).getRouter();
        router.navTo("login");
    }

    public onSignOut(): void {
        this.onLogout();
    }

    public onOpenAddResource(): void {
        (this.byId("addResourceOverlay") as VBox | undefined)?.setVisible(true);
    }

    public onCloseAddResource(): void {
        (this.byId("addResourceOverlay") as VBox | undefined)?.setVisible(false);
    }

    public onRefreshResources(): void {
        void this.loadResources(true);
    }

    public async onSubmitResource(): Promise<void> {
        const view = this.getView();
        if (!view) return;

        const model = view.getModel("res") as JSONModel;
        const form = model.getProperty("/form") as Record<string, any>;

        const resName = String(form.ResName || "").trim();
        const resType = String(form.ResType || "").trim();
        const customId = String(form.CustomId || "").trim();

        if (!resName || !resType || !customId) {
            MessageToast.show("Please fill all required fields");
            return;
        }

        const payload: Record<string, any> = {
            ResName: resName,
            ResType: resType,
            Specification: String(form.Specification || "").trim(),
            CustomId: customId
        };

        if (String(form.ResourceId || "").trim()) {
            payload["ResourceId"] = String(form.ResourceId).trim();
        }

        try {
            const token = this.getAuthToken();
            const csrfToken = await this.getCSRFToken();

            const res = await fetch(
                "/sap/opu/odata4/sap/zkontrolix_sb/srvd_a2x/sap/zkontrolix_sd/0001/Resource",
                {
                    method: "POST",
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`,
                        "x-csrf-token": csrfToken,
                        "X-Requested-With": "XMLHttpRequest"
                    },
                    body: JSON.stringify(payload)
                }
            );

            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            MessageToast.show("Resource created successfully!");

            model.setProperty("/form", {
                ResourceId: "",
                ResName: "",
                ResType: "",
                Specification: "",
                CustomId: ""
            });

            this.onCloseAddResource();
            await this.loadResources();

        } catch (e) {
            console.error("Create resource failed:", e);
            MessageToast.show("Failed to create resource");
        }
    }

    private async loadResources(showToast = false): Promise<void> {
        const view = this.getView();
        if (!view) return;

        const model = view.getModel("res") as JSONModel;
        const token = this.getAuthToken();

        if (!token) {
            console.warn("No auth token found, skipping loadResources.");
            const router = (this.getOwnerComponent() as UIComponent).getRouter();
            router.navTo("login");
            return;
        }

        try {
            const res = await fetch(
                "/sap/opu/odata4/sap/zkontrolix_sb/srvd_a2x/sap/zkontrolix_sd/0001/Resource?$top=500",
                {
                    method: "GET",
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${token}`,
                        "X-Requested-With": "XMLHttpRequest"
                    }
                }
            );

            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const payload = await res.json() as { value?: Array<Record<string, any>> };
            const rows = payload.value || [];

            model.setProperty("/rows", rows);
            model.setProperty("/rowCount", rows.length);
            model.setProperty("/connectionStatusText", "ONLINE");
            model.setProperty("/connectionStatusState", "Success");
            model.setProperty("/lastUpdated", new Date().toLocaleString());

            if (showToast) MessageToast.show(`Loaded ${rows.length} resources`);

        } catch (e) {
            model.setProperty("/connectionStatusText", "OFFLINE");
            model.setProperty("/connectionStatusState", "Error");
            if (showToast) MessageToast.show("Failed to load resources");
            console.error("Resources API error:", e);
        }
    }

    private getAuthToken(): string {
        return window.localStorage.getItem("machineApiToken") || "";
    }

    private async getCSRFToken(): Promise<string> {
        const token = this.getAuthToken();
        if (!token) return "";
        try {
            const res = await fetch(
                "/sap/opu/odata4/sap/zkontrolix_sb/srvd_a2x/sap/zkontrolix_sd/0001/Resource",
                {
                    method: "GET",
                    headers: {
                        "x-csrf-token": "fetch",
                        "Authorization": `Bearer ${token}`,
                        "X-Requested-With": "XMLHttpRequest"
                    }
                }
            );
            return res.headers.get("x-csrf-token") || "";
        } catch {
            return "";
        }
    }
}