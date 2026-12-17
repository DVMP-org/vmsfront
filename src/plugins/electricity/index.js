import manifest from "./manifest.json";
import routes from "./routes";

const electricityPlugin = {
  manifest,
  adminRoutes: routes.adminRoutes,
  residentRoutes: routes.residentRoutes,
  contributions: {
    routes: {
      "electricity.meters": routes.adminRoutes.find((route) => route.path === "/admin/meters")?.component,
    },
  },
};

export default electricityPlugin;
