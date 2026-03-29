import Capacitor
import Contacts

/// Local Capacitor plugin — no CocoaPods or SPM package required.
///
/// How to activate in Xcode (one-time):
///   1. Open ios/App/App.xcworkspace in Xcode.
///   2. In the Project Navigator, right-click the "App" group (blue folder icon).
///   3. Choose "Add Files to 'App'...".
///   4. Select this file (ContactsPlugin.swift) and click "Add".
///   5. Build the project. The Capacitor bridge auto-discovers the plugin.
///
/// The plugin registers itself as "NativeContacts" on the JS bridge.
/// Call it via registerPlugin('NativeContacts') in @capacitor/core.

@objc(ContactsPlugin)
public class ContactsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ContactsPlugin"
    public let jsName = "NativeContacts"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getContacts",        returnType: CAPPluginReturnPromise),
    ]

    /// Requests contacts permission. Returns { contacts: "granted" | "denied" }.
    /// If already granted (or limited on iOS 18+) returns immediately without
    /// showing the system prompt again.
    @objc func requestPermissions(_ call: CAPPluginCall) {
        let status = CNContactStore.authorizationStatus(for: .contacts)

        if status == .authorized {
            call.resolve(["contacts": "granted"])
            return
        }

        if #available(iOS 18.0, *) {
            if status == .limited {
                call.resolve(["contacts": "granted"])
                return
            }
        }

        CNContactStore().requestAccess(for: .contacts) { granted, error in
            if let error = error {
                call.reject(error.localizedDescription)
                return
            }
            call.resolve(["contacts": granted ? "granted" : "denied"])
        }
    }

    /// Returns all contacts the user has granted access to.
    /// Each entry: { name: { display: String }, emails: [{ address }], phones: [{ number }] }
    @objc func getContacts(_ call: CAPPluginCall) {
        let status = CNContactStore.authorizationStatus(for: .contacts)

        var isAllowed = (status == .authorized)
        if #available(iOS 18.0, *) {
            isAllowed = isAllowed || (status == .limited)
        }
        guard isAllowed else {
            call.reject("Contacts permission not granted")
            return
        }

        let store = CNContactStore()
        let keys: [CNKeyDescriptor] = [
            CNContactGivenNameKey  as CNKeyDescriptor,
            CNContactFamilyNameKey as CNKeyDescriptor,
            CNContactEmailAddressesKey as CNKeyDescriptor,
            CNContactPhoneNumbersKey   as CNKeyDescriptor,
        ]
        let request = CNFetchContactsRequest(keysToFetch: keys)

        var results: [[String: Any]] = []
        do {
            try store.enumerateContacts(with: request) { contact, _ in
                let full = "\(contact.givenName) \(contact.familyName)"
                    .trimmingCharacters(in: .whitespaces)
                let emails = contact.emailAddresses.map {
                    ["address": ($0.value as String).lowercased()]
                }
                let phones = contact.phoneNumbers.map {
                    ["number": $0.value.stringValue]
                }
                results.append([
                    "name":   ["display": full.isEmpty ? "Unknown" : full],
                    "emails": emails,
                    "phones": phones,
                ])
            }
            call.resolve(["contacts": results])
        } catch {
            call.reject("Failed to fetch contacts: \(error.localizedDescription)")
        }
    }
}
