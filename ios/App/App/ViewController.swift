import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {
    private var scrollBehaviorObserver: NSKeyValueObservation?

    override func viewDidLoad() {
        super.viewDidLoad()
        applyBackground()
        enforceScrollBehavior()

        if let scrollView = webView?.scrollView {
            scrollBehaviorObserver = scrollView.observe(
                \.contentInsetAdjustmentBehavior,
                options: [.new]
            ) { [weak self] sv, change in
                guard sv.contentInsetAdjustmentBehavior != .never else { return }
                DispatchQueue.main.async {
                    sv.contentInsetAdjustmentBehavior = .never
                    sv.bounces = false
                    sv.alwaysBounceVertical = false
                }
            }
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyBackground()
        enforceScrollBehavior()
    }

    private func applyBackground() {
        let bg = UIColor(red: 8.0/255.0, green: 18.0/255.0, blue: 37.0/255.0, alpha: 1.0)
        view.backgroundColor = bg
        webView?.backgroundColor = bg
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = bg
        webView?.scrollView.indicatorStyle = .white
    }

    private func enforceScrollBehavior() {
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
