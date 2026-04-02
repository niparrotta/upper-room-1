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
        view.backgroundColor = UIColor.clear
        webView?.backgroundColor = UIColor.clear
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = UIColor.clear
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.scrollView.indicatorStyle = .white
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
