import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {

    override func viewDidLoad() {
        super.viewDidLoad()
        applyFullScreen()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyFullScreen()
    }

    private func applyFullScreen() {
        let darkNavy = UIColor(red: 12/255, green: 21/255, blue: 40/255, alpha: 1.0)

        view.backgroundColor = darkNavy
        view.window?.backgroundColor = darkNavy
        webView?.backgroundColor = darkNavy
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = darkNavy
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.scrollView.indicatorStyle = .white
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
