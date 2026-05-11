import Controller from "sap/ui/core/mvc/Controller";
import UIComponent from "sap/ui/core/UIComponent";
import MessageToast from "sap/m/MessageToast";
import VBox from "sap/m/VBox";
import JSONModel from "sap/ui/model/json/JSONModel";

/**
 * @namespace ashu.ashu.controller
 */
export default class Employees extends Controller {

    public onInit(): void {
        const view = this.getView();
        if (!view) {
            return;
        }

        const employeesModel = new JSONModel({
            rows: [],
            rowCount: 0,
            connectionStatusText: "OFFLINE",
            connectionStatusState: "Error",
            lastUpdated: "-",
            form: {
                UserId: "",
                FirstName: "",
                LastName: "",
                Email: "",
                Phone: "",
                Password: "",
                ConfirmPassword: "",
                Role: "employee",
                IsSuper: 0,
                IsSupervisor: 0,
                IsActive: 1
            }
        });

        view.setModel(employeesModel, "emp");
        void this.loadEmployees();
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

    public onOpenAddEmployee(): void {
        (this.byId("addEmployeeOverlay") as VBox | undefined)?.setVisible(true);
    }

    public onCloseAddEmployee(): void {
        (this.byId("addEmployeeOverlay") as VBox | undefined)?.setVisible(false);
    }

    public onRefreshEmployees(): void {
        void this.loadEmployees(true);
    }

    public async onCreateEmployee(): Promise<void> {
        const view = this.getView();
        if (!view) {
            return;
        }
        const model = view.getModel("emp") as JSONModel;
        const form = model.getProperty("/form") as Record<string, any>;

        const firstName = String(form.FirstName || "").trim();
        const lastName = String(form.LastName || "").trim();
        const email = String(form.Email || "").trim();
        const phone = String(form.Phone || "").trim();
        const password = String(form.Password || "");
        const confirmPassword = String(form.ConfirmPassword || "");

        if (!firstName || !email || !phone || !password || !confirmPassword) {
            MessageToast.show("Please fill all required fields");
            return;
        }
        if (password !== confirmPassword) {
            MessageToast.show("Password and Confirm Password must match");
            return;
        }

        const role = String(form.Role || "employee");
        const isSuper = role === "super" ? 1 : 0;
        const isSupervisor = role === "supervisor" ? 1 : 0;

        const payload = {
            UserId: String(form.UserId || "").trim() || undefined,
            FirstName: firstName,
            LastName: lastName,
            Email: email,
            Phone: phone,
            Password: password,
            IsSuper: isSuper,
            IsSupervisor: isSupervisor,
            IsActive: Number(form.IsActive) ? 1 : 0
        } as Record<string, any>;

        // remove undefined fields (eg. UserId)
        Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

        try {
            // const res = await fetch(
            //     "/sap/opu/odata4/sap/zkontrolix_user_sb/srvd_a2x/sap/zkontrolix_user_sd/0001/User",
            //     {
            //         method: "POST",
            //         headers: {
            //             "Accept": "application/json",
            //             "Content-Type": "application/json"
            //         },
            //         body: JSON.stringify(payload)
            //     }
            // );
            const res = await fetch(
    "/sap/opu/odata4/sap/zkontrolix_user_sb/srvd_a2x/sap/zkontrolix_user_sd/0001/User",
    {
        method: "POST",
        headers: {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.getAuthToken()}`,
            "x-csrf-token": await this.getCSRFToken(),
            "X-Requested-With": "XMLHttpRequest"
        },
        body: JSON.stringify(payload)
    }
);

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            MessageToast.show("Employee created successfully");

            model.setProperty("/form", {
                UserId: "",
                FirstName: "",
                LastName: "",
                Email: "",
                Phone: "",
                Password: "",
                ConfirmPassword: "",
                Role: "employee",
                IsSuper: 0,
                IsSupervisor: 0,
                IsActive: 1
            });

            this.onCloseAddEmployee();
            await this.loadEmployees();
        } catch (e) {
            // eslint-disable-next-line no-console
            console.error("Create employee failed:", e);
            MessageToast.show("Failed to create employee");
        }
    }

    private async getCSRFToken(): Promise<string> {
    const token = this.getAuthToken();
    if (!token) return "";
    try {
        const res = await fetch(
            "/sap/opu/odata4/sap/zkontrolix_user_sb/srvd_a2x/sap/zkontrolix_user_sd/0001/User",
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

    private getAuthToken(): string {
    return window.localStorage.getItem("machineApiToken") || "";
}

private async loadEmployees(showToast = false): Promise<void> {
        const view = this.getView();
        if (!view) return;
        
        const model = view.getModel("emp") as JSONModel;
        const token = this.getAuthToken();

        if (!token) {
            console.warn("No auth token found, skipping loadEmployees to avoid 401.");
            const router = (this.getOwnerComponent() as UIComponent).getRouter();
            router.navTo("login");
            return;
        }

        try {
            const res = await fetch(
                "/sap/opu/odata4/sap/zkontrolix_user_sb/srvd_a2x/sap/zkontrolix_user_sd/0001/User?$top=500",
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
        

       const filterData = payload.value?.filter((item) => (item.IsSuper === 0 && item.IsSupervisor === 0)) || [];
      
        const rows = filterData || [];
        model.setProperty("/rows", rows);
        model.setProperty("/rowCount", rows.length);
        model.setProperty("/connectionStatusText", "ONLINE");
        model.setProperty("/connectionStatusState", "Success");
        model.setProperty("/lastUpdated", new Date().toLocaleString());

        if (showToast) MessageToast.show(`Loaded ${rows.length} employees`);

    } catch (e) {
        model.setProperty("/connectionStatusText", "OFFLINE");
        model.setProperty("/connectionStatusState", "Error");
        if (showToast) MessageToast.show("Failed to load employees");
        console.error("Employees API error:", e);
    }
}
    // private async loadEmployees(showToast = false): Promise<void> {
    //     const view = this.getView();
    //     if (!view) {
    //         return;
    //     }
    //     const model = view.getModel("emp") as JSONModel;

    //     try {
    //         const res = await fetch(
    //             "/sap/opu/odata4/sap/zkontrolix_user_sb/srvd_a2x/sap/zkontrolix_user_sd/0001/User?$top=500",
    //             {
    //                 method: "GET",
    //                 headers: {
    //                     "Accept": "application/json"
    //                 }
    //             }
    //         );

    //         if (!res.ok) {
    //             throw new Error(`HTTP ${res.status}`);
    //         }

    //         const payload = await res.json() as {
    //             value?: Array<Record<string, any>>;
    //         };

    //         const rows = payload.value || [];
    //         model.setProperty("/rows", rows);
    //         model.setProperty("/rowCount", rows.length);
    //         model.setProperty("/connectionStatusText", "ONLINE");
    //         model.setProperty("/connectionStatusState", "Success");
    //         model.setProperty("/lastUpdated", new Date().toLocaleString());

    //         if (showToast) {
    //             MessageToast.show(`Loaded ${rows.length} employees`);
    //         }
    //     } catch (e) {
    //         model.setProperty("/connectionStatusText", "OFFLINE");
    //         model.setProperty("/connectionStatusState", "Error");
    //         if (showToast) {
    //             MessageToast.show("Failed to load employees");
    //         }
    //         // eslint-disable-next-line no-console
    //         console.error("Employees API error:", e);
    //     }
    // }
}

