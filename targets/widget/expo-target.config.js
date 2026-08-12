/**
 * The Lock Screen widget target.
 *
 * `ios/` is gitignored — this project uses Continuous Native Generation, so the
 * Xcode project is rebuilt by `expo prebuild` and anything added to it by hand
 * is lost on the next build. The target is therefore declared here and
 * generated, which is the only durable way to add one to a CNG project.
 *
 * Read by @bacons/apple-targets. See README.md in this folder for the steps
 * that have to happen outside the repo.
 */
module.exports = config => ({
  type: "widget",
  name: "BecomingFoundationWidget",
  displayName: "Today's Foundation",
  icon: "../../assets/becoming-icon.png",
  // Both the app and the extension must be members of this group; it is the
  // only channel between the two sandboxes. The plugin mirrors the array from
  // app.json's ios.entitlements, and this states it explicitly so the widget
  // cannot silently lose the group if that key is ever edited.
  entitlements: {
    "com.apple.security.application-groups": [
      "group.com.andrewmckenzie.becomingplus",
    ],
  },
  frameworks: ["SwiftUI", "WidgetKit"],
  // MUST match the app, not the plugin's default of 18.0. iOS will not offer an
  // extension whose minimum OS is newer than the device — the app installs and
  // runs on 16.4, and a widget built for 18.0 is simply never registered on
  // anything older. This is the value that has to move if the app's own
  // deployment target ever changes.
  deploymentTarget: "16.4",
  colors: {
    // A rung of the Becoming+ ramp. Lock Screen widgets are rendered
    // monochrome by iOS, so this only shows where the system allows tint.
    $accent: "#55AEE3",
  },
});
