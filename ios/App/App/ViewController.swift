import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {

    private let appBackground = UIColor(red: 8.0/255.0, green: 18.0/255.0, blue: 37.0/255.0, alpha: 1.0)

    override func viewDidLoad() {
        super.viewDidLoad()
        applyDarkBackground()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyDarkBackground()
    }

    private func applyDarkBackground() {
        view.backgroundColor = appBackground
        webView?.backgroundColor = appBackground
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = appBackground
        webView?.scrollView.indicatorStyle = .white
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
