import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {

    override func viewDidLoad() {
        super.viewDidLoad()
        applyBackground()
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyBackground()
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
            self?.webView?.setNeedsLayout()
            self?.webView?.layoutIfNeeded()
            self?.webView?.evaluateJavaScript("window.dispatchEvent(new Event('resize'))", completionHandler: nil)
        }
    }

    private func applyBackground() {
        let navyColor = UIColor(red: 0.047, green: 0.082, blue: 0.157, alpha: 1)
        view.backgroundColor = navyColor
        webView?.backgroundColor = navyColor
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = navyColor
        webView?.scrollView.indicatorStyle = .white
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
