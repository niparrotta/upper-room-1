import UIKit
import Capacitor

@objc(ViewController)
class ViewController: CAPBridgeViewController {

    override func viewDidLoad() {
        super.viewDidLoad()
        applyBackground()
        #if DEBUG
        if #available(iOS 16.4, *) {
            webView?.isInspectable = true
        }
        #endif
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.scrollView.alwaysBounceHorizontal = false
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyBackground()
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.scrollView.alwaysBounceHorizontal = false
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
            guard let self = self, let webView = self.webView else { return }
            let frame = webView.frame
            webView.frame = CGRect(x: frame.minX, y: frame.minY,
                                   width: frame.width,
                                   height: frame.height - 1)
            webView.frame = frame
        }
    }

    private func applyBackground() {
        let navyColor = UIColor(red: 0.047, green: 0.082, blue: 0.157, alpha: 1)
        view.backgroundColor = navyColor
        webView?.backgroundColor = navyColor
        // Opaque web view avoids an empty (black) compositing layer before the first paint.
        webView?.isOpaque = true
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
