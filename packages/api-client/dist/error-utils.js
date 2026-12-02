import axios from "axios";
const FALLBACK_ERROR_MESSAGE = "Something went wrong. Please try again.";
function asRecord(value) {
    return value !== null && typeof value === "object"
        ? value
        : null;
}
export function getApiErrorStatus(error) {
    return axios.isAxiosError(error) ? error.response?.status : undefined;
}
export function parseApiError(error) {
    let message = FALLBACK_ERROR_MESSAGE;
    const fieldErrors = {};
    if (axios.isAxiosError(error)) {
        const axiosError = error;
        const responseData = asRecord(axiosError.response?.data);
        const responseMessage = (typeof responseData?.message === "string" && responseData.message) ||
            (typeof responseData?.detail === "string" && responseData.detail) ||
            null;
        if (responseMessage) {
            message = responseMessage;
        }
        else if (axiosError.message) {
            message = axiosError.message;
        }
        if (Array.isArray(responseData?.detail)) {
            for (const itemValue of responseData.detail) {
                const item = asRecord(itemValue);
                const location = Array.isArray(item?.loc) ? item.loc : [];
                const field = location.at(-1);
                if (typeof field === "string" && typeof item?.msg === "string") {
                    fieldErrors[field] = item.msg;
                }
            }
        }
        const errors = asRecord(responseData?.errors);
        if (errors) {
            for (const [field, value] of Object.entries(errors)) {
                if (Array.isArray(value) && value.length > 0) {
                    fieldErrors[field] = String(value[0]);
                }
                else if (value) {
                    fieldErrors[field] = String(value);
                }
            }
        }
    }
    else if (error instanceof Error && error.message) {
        message = error.message;
    }
    return { message, fieldErrors };
}
//# sourceMappingURL=error-utils.js.map