import AppIntents
import SwiftUI

/// Le « + » du petit ticket, où iOS n'accepte pas de lien. Dans les deux cibles :
/// avec `openAppWhenRun`, iOS exécute l'intention dans l'app.
struct OuvrirAjoutIntent: AppIntent {
  static var title: LocalizedStringResource = "Noter un produit dans Courses"
  static var openAppWhenRun = true
  static var isDiscoverable = false
  static let adresse = URL(string: "coursesapp://ajout")!
  @MainActor func perform() async throws -> some IntentResult {
    EnvironmentValues().openURL(Self.adresse)
    return .result()
  }
}
