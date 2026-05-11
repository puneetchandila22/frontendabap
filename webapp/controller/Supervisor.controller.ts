import Controller from "sap/ui/core/mvc/Controller";
import UIComponent from "sap/ui/core/UIComponent";
import MessageToast from "sap/m/MessageToast";
import VBox from "sap/m/VBox";
import JSONModel from "sap/ui/model/json/JSONModel";

/**
 * @namespace ashu.ashu.controller
 */
export default class Supervisor extends Controller {

    public onInit(): void {
        const view = this.getView();
        if (!view) return;

        const supModel = new JSONModel({
            rows: [],
            rowCount: 0,
            connectionStatusText: "OFFLINE",
            connectionStatusState: "Error",
            lastUpdated: "-",
            form: {
                SupervisorId: "",
                FirstName: "",
                LastName: "",
                Email: "",
                Phone: "",
                Password: "",
                IsSuper: 0,
                IsSupervisor: 1,
                IsVerified: 1,
                IsActive: 1,
                AssignedResources: "[]",
                AssignedEmployees: "[]",
                CpnyName: "",
                Address: "",
                Gstin: "",
                BankName: "",
                AccountNo: "",
                IfscCode: ""
            }
        });

        view.setModel(supModel, "sup");
        void this.loadSupervisors();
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

    public onOpenAddSupervisor(): void {
        (this.byId("addSupervisorOverlay") as VBox | undefined)?.setVisible(true);
    }

    public onCloseAddSupervisor(): void {
        (this.byId("addSupervisorOverlay") as VBox | undefined)?.setVisible(false);
    }

    public onRefreshSupervisors(): void {
        void this.loadSupervisors(true);
    }

    public async onCreateSupervisor(): Promise<void> {
        const view = this.getView();
        if (!view) return;

        const model = view.getModel("sup") as JSONModel;
        const form = model.getProperty("/form") as Record<string, any>;

        const firstName = String(form.FirstName || "").trim();
        const lastName = String(form.LastName || "").trim();
        const email = String(form.Email || "").trim();
        const phone = String(form.Phone || "").trim();
        const password = String(form.Password || "").trim();

        if (!firstName || !email || !phone || !password) {
            MessageToast.show("Please fill all required fields");
            return;
        }

        const payload: Record<string, any> = {
            FirstName: firstName,
            LastName: lastName,
            Email: email,
            Phone: phone,
            Password: password,
            IsSuper: 0,
            IsSupervisor: 1,
            IsVerified: 1,
            IsActive: 1,
            AssignedResources: String(form.AssignedResources || "[]"),
            AssignedEmployees: String(form.AssignedEmployees || "[]"),
            CpnyName: String(form.CpnyName || ""),
            Address: String(form.Address || ""),
            Gstin: String(form.Gstin || ""),
            BankName: String(form.BankName || ""),
            AccountNo: String(form.AccountNo || ""),
            IfscCode: String(form.IfscCode || "")
        };

        if (String(form.SupervisorId || "").trim()) {
            payload["SupervisorId"] = String(form.SupervisorId).trim();
        }

        try {
            const token = this.getAuthToken();
            const csrfToken = await this.getCSRFToken();

            const res = await fetch(
                "/sap/opu/odata4/sap/zrsrc_sb/srvd_a2x/sap/zrsrc_sd/0001/Supervisor",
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

            MessageToast.show("Supervisor created successfully!");

            model.setProperty("/form", {
                SupervisorId: "",
                FirstName: "",
                LastName: "",
                Email: "",
                Phone: "",
                Password: "",
                IsSuper: 0,
                IsSupervisor: 1,
                IsVerified: 1,
                IsActive: 1,
                AssignedResources: "[]",
                AssignedEmployees: "[]",
                CpnyName: "",
                Address: "",
                Gstin: "",
                BankName: "",
                AccountNo: "",
                IfscCode: ""
            });

            this.onCloseAddSupervisor();
            await this.loadSupervisors();

        } catch (e) {
            console.error("Create supervisor failed:", e);
            MessageToast.show("Failed to create supervisor");
        }
    }

    private async loadSupervisors(showToast = false): Promise<void> {
        const view = this.getView();
        if (!view) return;

        const model = view.getModel("sup") as JSONModel;
        const token = this.getAuthToken();

        if (!token) {
            console.warn("No auth token found, skipping loadSupervisors.");
            const router = (this.getOwnerComponent() as UIComponent).getRouter();
            router.navTo("login");
            return;
        }

        try {
            const res = await fetch(
                "/sap/opu/odata4/sap/zrsrc_sb/srvd_a2x/sap/zrsrc_sd/0001/Supervisor?$top=500",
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

            if (showToast) MessageToast.show(`Loaded ${rows.length} supervisors`);

        } catch (e) {
            model.setProperty("/connectionStatusText", "OFFLINE");
            model.setProperty("/connectionStatusState", "Error");
            if (showToast) MessageToast.show("Failed to load supervisors");
            console.error("Supervisors API error:", e);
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
                "/sap/opu/odata4/sap/zrsrc_sb/srvd_a2x/sap/zrsrc_sd/0001/Supervisor",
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